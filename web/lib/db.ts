/**
 * Client-only DuckDB-WASM engine.
 *
 * Everything is loaded locally from /duckdb/ and /data/ (static export on
 * Vercel) — no CDN. The module never touches DuckDB at import time so SSR /
 * static prerender stay safe; call `initDb()` from client code (or just call
 * `query()`, which initializes on demand).
 */

import { PLAYER_NAME_OVERRIDES, RAW_PLAYER_ALIASES } from "./player-names";
import type { Row } from "./types";

/** Parquet snapshots produced by web/scripts/export_web_data.py. */
const PARQUET_FILES = [
  "fact_match",
  "fact_innings",
  "v_match_summary",
  "v_batting_innings",
  "v_bowling_innings",
  "fact_phase_batting",
  "fact_phase_bowling",
  "fact_player_match",
  "v_team_summary",
  "dim_player",
  "dim_team",
  "dim_season",
  "v_player_career",
  "v_player_career_with_super_over",
  "v_player_career_by_league",
  "v_player_career_by_league_with_super_over",
  "fact_wicket",
  "v_match_partnerships",
  "agg_match_phase",
  "agg_matchup",
] as const;

/** DATE columns are normalized to Python-pandas style "YYYY-MM-DD 00:00:00". */
const DATE_KEYS = new Set(["match_date", "start_date", "end_date"]);

// Structural view of apache-arrow objects we touch (avoids a direct dependency
// on the arrow package's type surface).
interface ArrowTableLike {
  schema: { fields: Array<{ name: string }> };
  toArray(): Array<{ toJSON(): Record<string, unknown> }>;
}

interface DuckDBModule {
  AsyncDuckDB: new (
    logger: unknown,
    worker: Worker
  ) => {
    instantiate(mainModuleURL: string, pthreadWorkerURL?: string | null): Promise<void>;
    open(config: Record<string, unknown>): Promise<void>;
    connect(): Promise<AsyncDuckDBConnectionLike>;
    registerFileURL(
      name: string,
      url: string,
      protocol: number,
      directIO: boolean
    ): Promise<void>;
  };
  VoidLogger: new () => unknown;
  DuckDBDataProtocol: { HTTP: number };
}

interface AsyncDuckDBConnectionLike {
  query(text: string): Promise<ArrowTableLike>;
  prepare(text: string): Promise<{
    query(...params: unknown[]): Promise<ArrowTableLike>;
    close(): Promise<void>;
  }>;
}

let connPromise: Promise<AsyncDuckDBConnectionLike> | null = null;

function absoluteUrl(path: string): string {
  // No basePath configured (next.config.ts); origin-relative is enough, but an
  // absolute URL keeps DuckDB's HTTP reader unambiguous.
  const origin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost";
  return `${origin}${path.startsWith("/") ? "" : "/"}${path}`;
}

function formatStamp(ms: number): string {
  // DATE32 arrives as epoch milliseconds at UTC midnight.
  const iso = new Date(ms).toISOString();
  return `${iso.slice(0, 10)} 00:00:00`;
}

function normalizeValue(key: string, value: unknown): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value === "bigint") return Number(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return null; // JSON-safe (pandas NaN equivalent)
    if (DATE_KEYS.has(key)) return formatStamp(value);
    return value;
  }
  if (value instanceof Date) {
    if (DATE_KEYS.has(key)) return formatStamp(value.getTime());
    return value;
  }
  if (typeof value === "string") {
    if (DATE_KEYS.has(key) && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return `${value} 00:00:00`;
    }
    return value;
  }
  if (typeof value === "object") {
    // Decimal128 fallback (should not happen with castDecimalToDouble).
    const text = String(value);
    const num = Number(text);
    if (Number.isFinite(num)) return num;
    if (DATE_KEYS.has(key) && /^\d{4}-\d{2}-\d{2}$/.test(text)) {
      return `${text} 00:00:00`;
    }
    return text;
  }
  return value;
}

/** Replace Cricsheet abbreviated player names with preferred common names. */
function applyPreferredPlayerNames(row: Row): void {
  for (const key of Object.keys(row)) {
    const value = row[key];
    if (typeof value !== "string") continue;

    if (key === "player_of_match") {
      const winnerId = row.player_of_match_id;
      const winner =
        typeof winnerId === "string" ? PLAYER_NAME_OVERRIDES[winnerId] : undefined;
      row[key] = winner ?? RAW_PLAYER_ALIASES[value] ?? value;
      continue;
    }
    if (key !== "name" && !key.endsWith("_name")) continue;

    // Prefer the id-keyed override so duplicated raw names stay unambiguous.
    const idKey = key === "name" ? "id" : `${key.slice(0, -5)}_id`;
    const id = row[idKey] ?? row.player_id;
    const override = typeof id === "string" ? PLAYER_NAME_OVERRIDES[id] : undefined;
    if (override) {
      row[key] = override;
    } else {
      const alias = RAW_PLAYER_ALIASES[value];
      if (alias) row[key] = alias;
    }
  }
}

function normalizeTable(table: ArrowTableLike): Row[] {
  const keys = table.schema.fields.map((field) => field.name);
  const rows: Row[] = [];
  for (const row of table.toArray()) {
    const json = row.toJSON();
    const out: Row = {};
    for (const key of keys) out[key] = normalizeValue(key, json[key]);
    applyPreferredPlayerNames(out);
    rows.push(out);
  }
  return rows;
}

async function createConnection(): Promise<AsyncDuckDBConnectionLike> {
  if (typeof window === "undefined") {
    throw new Error("DuckDB-WASM can only run in the browser (client-only).");
  }

  const mod = (await import("@duckdb/duckdb-wasm")) as unknown as DuckDBModule;
  const workerScript = absoluteUrl("/duckdb/duckdb-browser-eh.worker.js");
  const wasmMain = absoluteUrl("/duckdb/duckdb-eh.wasm");

  // The published worker script uses importScripts() on itself when loaded
  // directly; wrapping it in a Blob worker keeps it same-origin and CSP-simple.
  const blob = new Blob([`importScripts(${JSON.stringify(workerScript)});`], {
    type: "text/javascript",
  });
  const worker = new Worker(URL.createObjectURL(blob));

  const db = new mod.AsyncDuckDB(new mod.VoidLogger(), worker);
  try {
    await db.instantiate(wasmMain);
    await db.open({
      query: { castBigIntToDouble: true, castDecimalToDouble: true },
      filesystem: { reliableHeadRequests: true, allowFullHTTPReads: true },
    });

    const conn = await db.connect();

    // HTTP range requests against the static parquet snapshots.
    for (const name of PARQUET_FILES) {
      try {
        await db.registerFileURL(
          `data/${name}.parquet`,
          absoluteUrl(`/data/${name}.parquet`),
          mod.DuckDBDataProtocol.HTTP,
          false
        );
      } catch (err) {
        throw new Error(
          `Failed to register parquet file data/${name}.parquet — ` +
            `make sure web/public/data/ exists (run web/scripts/export_web_data.py). ` +
            `Cause: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }

    // Views with the exact table names used by the data layer SQL
    // verbatim.
    for (const name of PARQUET_FILES) {
      try {
        await conn.query(
          `CREATE VIEW IF NOT EXISTS ${name} AS SELECT * FROM read_parquet('data/${name}.parquet')`
        );
      } catch (err) {
        throw new Error(
          `Failed to create view ${name} from data/${name}.parquet — ` +
            `the snapshot may be missing or corrupt (re-run web/scripts/export_web_data.py). ` +
            `Cause: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }

    return conn;
  } catch (err) {
    throw new Error(
      `DuckDB-WASM initialization failed (local bundles in /duckdb/): ` +
        `${err instanceof Error ? err.message : String(err)}`
    );
  }
}

function getConnection(): Promise<AsyncDuckDBConnectionLike> {
  if (!connPromise) {
    connPromise = createConnection().catch((err) => {
      connPromise = null; // allow retry on next call
      throw err;
    });
  }
  return connPromise;
}

/** Initialize the engine eagerly (optional — query() does it lazily). */
export async function initDb(): Promise<void> {
  await getConnection();
}

/** Run SQL and return plain JSON-safe rows (BigInt → number, DATE →
 * "YYYY-MM-DD 00:00:00", NULL → null). Positional `?` parameters supported. */
export async function query<T = Row>(
  sql: string,
  params: unknown[] = []
): Promise<T[]> {
  const conn = await getConnection();
  let table: ArrowTableLike;
  try {
    if (params.length > 0) {
      const stmt = await conn.prepare(sql);
      try {
        table = await stmt.query(...params);
      } finally {
        await stmt.close();
      }
    } else {
      table = await conn.query(sql);
    }
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    const snippet = sql.replace(/\s+/g, " ").trim().slice(0, 240);
    throw new Error(`DuckDB query failed: ${detail}\nSQL: ${snippet}`);
  }
  return normalizeTable(table) as T[];
}

/** Run SQL expected to return at most one row (null when empty). */
export async function queryOne<T = Row>(
  sql: string,
  params: unknown[] = []
): Promise<T | null> {
  const rows = await query<T>(sql, params);
  return rows.length > 0 ? rows[0] : null;
}
