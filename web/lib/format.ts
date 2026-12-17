/**
 * CricScope — shared UI formatting helpers.
 * Mirrors the Python formatters in app/utils/format.py.
 * UI formatting only; data-shaping belongs to web/lib/data.ts.
 */

const FALLBACK = "—";

/** 13299 → "13,299". Null/undefined/NaN → "—". */
export function fmtInt(value: number | null | undefined, fallback: string = FALLBACK): string {
  if (value === null || value === undefined || Number.isNaN(value)) return fallback;
  return value.toLocaleString("en-US");
}

/** 42.49 → "42.5". decimals defaults to 1. Null/undefined/NaN → "—". */
export function fmtDec(
  value: number | null | undefined,
  decimals = 1,
  fallback: string = FALLBACK,
): string {
  if (value === null || value === undefined || Number.isNaN(value)) return fallback;
  return value.toFixed(decimals);
}

/** 1440885 → "1.4M", 6293 → "6,293". For hero KPIs. */
export function fmtCompact(value: number | null | undefined, fallback: string = FALLBACK): string {
  if (value === null || value === undefined || Number.isNaN(value)) return fallback;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 10_000) return `${(value / 1000).toFixed(1)}k`;
  return value.toLocaleString("en-US");
}

/** "Virat Kohli" → "VK" (first + last, up to 2 chars). */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** (113, true) → "113*" ; null → "—". */
export function score(runs: number | null | undefined, notOut?: boolean | null): string {
  if (runs === null || runs === undefined || Number.isNaN(runs)) return FALLBACK;
  return notOut ? `${runs}*` : `${runs}`;
}

/** "2026-12-04 00:00:00" | "2026-12-04" → "4 Dec 2026". */
export function fmtDate(value: string | null | undefined, fallback: string = FALLBACK): string {
  if (!value) return fallback;
  const day = value.slice(0, 10);
  const [y, m, d] = day.split("-").map(Number);
  if (!y || !m || !d) return value;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${d} ${months[m - 1]} ${y}`;
}

/** Uppercase result token for ResultChip: "won"/"lost"/"tied"/"no result"/"W" → W|L|T|N. */
export function resultToken(result: string | null | undefined): "W" | "L" | "T" | "N" {
  const r = (result ?? "").trim().toLowerCase();
  if (r === "w" || r.startsWith("won")) return "W";
  if (r === "l" || r.startsWith("lost") || r.startsWith("loss")) return "L";
  if (r === "t" || r.startsWith("tied") || r.startsWith("tie")) return "T";
  return "N";
}

/** Role label fallback: keeps "Batting allrounder" style copy intact. */
export function roleLabel(role: string | null | undefined, fallback = "Player"): string {
  const r = (role ?? "").trim();
  return r.length > 0 ? r : fallback;
}
