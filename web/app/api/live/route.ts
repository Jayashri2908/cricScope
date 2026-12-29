import { NextResponse } from "next/server";
import { normaliseUpstream, type LivePayload } from "@/lib/live";

/**
 * GET /api/live — cached proxy for CricketData.org (CricAPI) current matches.
 *
 * The free plan allows 100 hits/day, so the response is cached twice:
 *  - in memory on the function instance (survives CDN misses while warm)
 *  - at the Vercel CDN via `Cache-Control: s-maxage` (set per response)
 * The TTL adapts to the quota reported by the provider: 60s while the day's
 * budget is healthy, stretching to 30 minutes when it runs low.
 */

export const dynamic = "force-dynamic";

const UPSTREAM_URL = "https://api.cricapi.com/v1/currentMatches";
const REQUEST_TIMEOUT_MS = 9_000;
const FAILURE_BACKOFF_MS = 60_000;
const FAILURE_CACHE_SECONDS = 60;
const UNAVAILABLE = "Live scores are temporarily unavailable.";

let memory: { payload: LivePayload; expiresAt: number } | null = null;
let lastFailure: { at: number; message: string } | null = null;

function ttlForQuota(used: number, limit: number): number {
  const remaining = Math.max(limit - used, 0);
  if (remaining >= 50) return 60;
  if (remaining >= 25) return 120;
  if (remaining >= 12) return 300;
  if (remaining >= 5) return 600;
  return 1800;
}

function successResponse(payload: LivePayload, ttlSeconds: number) {
  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": `public, max-age=0, s-maxage=${ttlSeconds}, stale-while-revalidate=${ttlSeconds * 4}`,
    },
  });
}

function failureResponse(status: number, message: string, cacheSeconds: number) {
  return NextResponse.json(
    { ok: false, error: message },
    {
      status,
      headers: {
        "Cache-Control": cacheSeconds > 0 ? `public, max-age=0, s-maxage=${cacheSeconds}` : "no-store",
      },
    },
  );
}

export async function GET() {
  const key = process.env.CRICKETDATA_API_KEY;
  if (!key) {
    return failureResponse(503, "Live scores are not configured.", 0);
  }

  const now = Date.now();
  if (memory && memory.expiresAt > now) {
    const remaining = Math.max(1, Math.ceil((memory.expiresAt - now) / 1000));
    return successResponse(memory.payload, remaining);
  }
  if (lastFailure && now - lastFailure.at < FAILURE_BACKOFF_MS) {
    return failureResponse(502, lastFailure.message, FAILURE_CACHE_SECONDS);
  }

  try {
    const url = `${UPSTREAM_URL}?apikey=${encodeURIComponent(key)}&offset=0`;
    const res = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: { Accept: "application/json" },
    });
    const raw: unknown = await res.json().catch(() => null);
    const body =
      raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null;

    if (!res.ok || !body || body.status !== "success") {
      const reason =
        body && typeof body.reason === "string"
          ? body.reason
          : body && typeof body.error === "string"
            ? body.error
            : `http ${res.status}`;
      console.warn("[live] upstream returned an error:", reason);
      lastFailure = { at: Date.now(), message: UNAVAILABLE };
      return failureResponse(502, UNAVAILABLE, FAILURE_CACHE_SECONDS);
    }

    const info =
      body.info && typeof body.info === "object" && !Array.isArray(body.info)
        ? (body.info as Record<string, unknown>)
        : null;
    const used = typeof info?.hitsToday === "number" ? info.hitsToday : 0;
    const limit =
      typeof info?.hitsLimit === "number" && info.hitsLimit > 0 ? info.hitsLimit : 100;
    const ttl = ttlForQuota(used, limit);

    const normalised = normaliseUpstream(body.data, ttl);
    if (!normalised) {
      console.warn("[live] upstream payload had no match list.");
      lastFailure = { at: Date.now(), message: UNAVAILABLE };
      return failureResponse(502, UNAVAILABLE, FAILURE_CACHE_SECONDS);
    }

    const payload: LivePayload = {
      ok: true,
      updatedAt: new Date().toISOString(),
      ...normalised,
    };
    memory = { payload, expiresAt: Date.now() + ttl * 1000 };
    lastFailure = null;
    return successResponse(payload, ttl);
  } catch (err) {
    console.warn("[live] fetch failed:", err instanceof Error ? err.message : "unknown error");
    lastFailure = { at: Date.now(), message: UNAVAILABLE };
    return failureResponse(502, UNAVAILABLE, FAILURE_CACHE_SECONDS);
  }
}
