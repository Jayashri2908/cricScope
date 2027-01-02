/**
 * Data API for the CricScope web app.
 *
 * Every function runs SQL against DuckDB-WASM (adapted only where the export
 * script pre-materializes fact_delivery dependencies), returns snake_case
 * keys and applies consistent rounding/null behavior. All data comes from
 * the engine in ./db.ts (never demo data).
 */

import { query, queryOne } from "./db";
import { PLAYER_NAME_OVERRIDES } from "./player-names";
import {
  DISMISSAL_LABELS,
  FORMATS,
  LEAGUE_FILTER,
  PLAYER_META,
  PLAYER_NAMES,
  TOURNAMENT_BY_KEY,
  TOURNAMENTS,
  type TournamentPreset,
} from "./constants";
import type {
  BattingVenueSplit,
  BowlingVenueSplit,
  DataStatus,
  FormatSplit,
  FormBattingInnings,
  FormBowlingSpell,
  InningsRow,
  LatestBattingHighlight,
  LatestBowlingHighlight,
  LatestCompetition,
  LatestHighlights,
  LatestMatchRow,
  LeaderboardRow,
  MatchDetail,
  MatchListRow,
  MatchupRow,
  OpponentBattingSplit,
  OpponentBowlingSplit,
  PhaseRow,
  PlayerForm,
  PlayerMatchups,
  PlayerProfile,
  PlayerSplit,
  PlayerSummary,
  PlayerVenueSplits,
  RecentBatting,
  RecentBowling,
  Row,
  SeasonValue,
  StandingRow,
  TeamDetail,
  TeamRow,
  TournamentDetail,
  TournamentSummary,
} from "./types";

/* ------------------------------------------------------------------ */
/* Value coercion helpers                                             */
/* ------------------------------------------------------------------ */

/** Coerce a value to an integer; invalid or missing values become 0. */
export function toInt(value: unknown): number {
  if (value === null || value === undefined || value === false) return 0;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.trunc(n);
}

/** Coerce a value to a finite float; invalid or missing values become 0. */
export function toFloat(value: unknown): number {
  if (value === null || value === undefined || value === false) return 0;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Python round() half-even rounding on the exact binary value of the double.
 * JS Math.round/toFixed differ (round(12.625, 2): Python 12.62, JS 12.63).
 */
export function pyRound(value: number, digits: number): number {
  if (!Number.isFinite(value)) return value;
  if (value === 0) return 0;
  const buf = new DataView(new ArrayBuffer(8));
  buf.setFloat64(0, value);
  const hi = buf.getUint32(0);
  const lo = buf.getUint32(4);
  const negative = hi >>> 31 === 1;
  const expBits = (hi >>> 20) & 0x7ff;
  const fracHi = hi & 0xfffff;
  let exponent: number;
  let mantissa: bigint;
  if (expBits === 0) {
    exponent = -1074;
    mantissa = (BigInt(fracHi) << 32n) | BigInt(lo);
  } else {
    exponent = expBits - 1075;
    mantissa = ((BigInt(fracHi) | 0x100000n) << 32n) | BigInt(lo);
  }
  if (mantissa === 0n) return 0;
  const p = exponent + digits;
  if (p >= 0) return value; // value * 10^digits is already an exact integer
  const num = mantissa * 5n ** BigInt(digits);
  const den = 1n << BigInt(-p);
  let q = num / den;
  const r = num % den;
  const twice = r * 2n;
  if (twice > den || (twice === den && q % 2n === 1n)) q += 1n;
  if (q > BigInt(Number.MAX_SAFE_INTEGER)) return value; // unreachable for our data
  const result = Number(q) / 10 ** digits;
  return negative ? -result : result;
}

/** Return "—" for null or zero, else the integer as text. */
function scoreText(value: unknown): string {
  if (value === null || value === undefined) return "—";
  const score = toInt(value);
  return score ? String(score) : "—";
}

/** Python str.title() for unmapped dismissal kinds. */
function pyTitle(text: string): string {
  return text.replace(
    /[A-Za-z]+/g,
    (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
  );
}

/* ------------------------------------------------------------------ */
/* 3600s memoization (query outputs are JSON-safe)                     */
/* ------------------------------------------------------------------ */

const CACHE_TTL_MS = 3600_000;
const cache = new Map<string, { expires: number; value: unknown }>();

async function memo<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  const now = Date.now();
  if (hit && hit.expires > now) {
    return JSON.parse(JSON.stringify(hit.value)) as T;
  }
  const fresh = await fn();
  const stored = JSON.parse(JSON.stringify(fresh)) as T;
  cache.set(key, { expires: now + CACHE_TTL_MS, value: stored });
  return JSON.parse(JSON.stringify(stored)) as T;
}

/* ------------------------------------------------------------------ */
/* Summary helpers                                                     */
/* ------------------------------------------------------------------ */

function inferKind(row: Row): string {
  const wickets = toInt(row.wickets);
  const runs = toInt(row.runs);
  const battingInnings = toInt(row.batting_innings);
  const bowlingInnings = toInt(row.bowling_innings);
  if (wickets >= 40 && battingInnings >= 30 && runs >= 800) return "allrounder";
  if (bowlingInnings >= 30 && wickets >= 40 && runs < 1000) return "bowling";
  return "batting";
}

function computeRole(row: Row, kind: string): string {
  if (toInt(row.stumpings) >= 15) return "Wicketkeeper batter";
  if (kind === "allrounder") return "All-rounder";
  if (kind === "bowling") return "Bowler";
  const innings = Math.max(toInt(row.batting_innings), 1);
  return toInt(row.runs) / innings >= 25 ? "Top-order batter" : "Batter";
}

function summary(row: Row): PlayerSummary {
  const playerId = String(row.player_id);
  const meta = PLAYER_META[playerId] ?? {};
  const kind = meta.kind || inferKind(row);
  const country = meta.country || (row.country as string | null) || null;
  let team = meta.team || (row.team as string | null) || country;
  if (team !== null && team === country) team = "International";
  return {
    id: playerId,
    name:
      PLAYER_NAMES[playerId] ||
      meta.name ||
      (row.player_name as string | null) ||
      "Unknown player",
    country,
    country_code: meta.country_code ?? "",
    team,
    role: meta.role || computeRole(row, kind),
    kind,
    batting: meta.batting ?? "—",
    bowling: meta.bowling ?? "—",
    age: meta.age ?? null,
    born: meta.born ?? "",
    matches: toInt(row.matches),
    runs: toInt(row.runs),
    wickets: toInt(row.wickets),
    stumpings: toInt(row.stumpings),
  };
}

const CONTEXT_SQL = `
WITH team_counts AS (
    SELECT pm.player_id, pm.team_id, dt.team_name, pm.league_id, count(*) AS n
    FROM fact_player_match pm
    JOIN dim_team dt ON pm.team_id = dt.team_id
    GROUP BY pm.player_id, pm.team_id, dt.team_name, pm.league_id
), ranked AS (
    SELECT *,
           row_number() OVER (
               PARTITION BY player_id
               ORDER BY (league_id = 't20i_male') DESC, n DESC
           ) AS rn
    FROM team_counts
)
SELECT c.player_id, c.player_name, c.matches, c.runs, c.wickets, c.stumpings,
       c.batting_innings, c.bowling_innings,
       max(CASE WHEN r.rn = 1 THEN r.team_name END) AS team,
       max(CASE WHEN r.league_id = 't20i_male' THEN r.team_name END) AS country
FROM v_player_career c
LEFT JOIN ranked r ON r.player_id = c.player_id
GROUP BY c.player_id, c.player_name, c.matches, c.runs, c.wickets, c.stumpings,
         c.batting_innings, c.bowling_innings
`;

async function summaryForId(playerId: string): Promise<PlayerSummary | null> {
  const rows = await query<Row>(
    `${CONTEXT_SQL} HAVING c.player_id = ?`,
    [playerId]
  );
  return rows.length > 0 ? summary(rows[0]) : null;
}

async function careerRow(
  playerId: string,
  includeSuperOver: boolean
): Promise<Row | null> {
  const view = includeSuperOver
    ? "v_player_career_with_super_over"
    : "v_player_career";
  return queryOne<Row>(`SELECT * FROM ${view} WHERE player_id = ?`, [playerId]);
}

async function leagueRow(
  playerId: string,
  leagueId: string,
  includeSuperOver: boolean
): Promise<Row | null> {
  const view = includeSuperOver
    ? "v_player_career_by_league_with_super_over"
    : "v_player_career_by_league";
  return queryOne<Row>(
    `SELECT * FROM ${view} WHERE player_id = ? AND league_id = ?`,
    [playerId, leagueId]
  );
}

function leagueExtra(column: string, leagueId: string | null): [string, unknown[]] {
  if (leagueId) return [` AND ${column} = ?`, [leagueId]];
  return ["", []];
}

function soFilter(column: string, includeSuperOver: boolean): string {
  return includeSuperOver ? "" : ` AND ${column}.super_over = false`;
}

/* ------------------------------------------------------------------ */
/* Public player APIs                                                 */
/* ------------------------------------------------------------------ */

/** Top 250 players by matches. */
export async function listPlayers(): Promise<PlayerSummary[]> {
  return memo("list_players", async () => {
    const rows = await query<Row>(
      `${CONTEXT_SQL} ORDER BY c.matches DESC, c.player_id ASC LIMIT 250`
    );
    return rows.map(summary);
  });
}

/** Search dim_player name and unique_name, limit 20.
 * Empty query → first 20 of list_players(). */
export async function searchPlayers(queryText: string): Promise<PlayerSummary[]> {
  const q = (queryText || "").trim();
  if (!q) return (await listPlayers()).slice(0, 20);
  return memo(`search:${q.toLowerCase()}`, async () => {
    const lowered = q.toLowerCase();
    // Preferred display names differ from Cricsheet's raw names ("Virat Kohli"
    // vs "V Kohli"), so match overrides that start with the query in JS and add
    // their ids to the SQL. Surnames already match the raw name in SQL.
    const aliasIds = Object.keys(PLAYER_NAME_OVERRIDES).filter((id) =>
      PLAYER_NAME_OVERRIDES[id].toLowerCase().startsWith(lowered)
    );
    const aliasClause =
      aliasIds.length > 0
        ? ` OR d.player_id IN (${aliasIds.map(() => "?").join(", ")})`
        : "";
    const rows = await query<{ player_id: string }>(
      `
        SELECT d.player_id, c.matches
        FROM dim_player d
        LEFT JOIN v_player_career c ON c.player_id = d.player_id
        WHERE lower(d.name) LIKE ? OR lower(d.unique_name) LIKE ?${aliasClause}
        ORDER BY c.matches DESC NULLS LAST
        LIMIT 20
      `,
      [`%${lowered}%`, `%${lowered}%`, ...aliasIds]
    );
    const ids: string[] = [];
    const seen = new Set<string>();
    for (const row of rows) {
      if (!seen.has(row.player_id)) {
        seen.add(row.player_id);
        ids.push(row.player_id);
      }
    }
    if (ids.length === 0) return [];
    const marks = ids.map(() => "?").join(", ");
    const ctxRows = await query<Row>(
      `${CONTEXT_SQL} HAVING c.player_id IN (${marks})`,
      ids
    );
    const summaries = new Map<string, PlayerSummary>();
    for (const row of ctxRows) summaries.set(String(row.player_id), summary(row));
    return ids
      .map((id) => summaries.get(id))
      .filter((s): s is PlayerSummary => s !== undefined);
  });
}

async function seasonBatting(
  playerId: string,
  leagueId: string | null,
  includeSuperOver: boolean
): Promise<SeasonValue[]> {
  const [extra, params] = leagueExtra("b.league_id", leagueId);
  const rows = await query<{ season: unknown; runs: unknown }>(
    `
        SELECT ds.start_year AS season, sum(b.runs) AS runs
        FROM v_batting_innings b
        JOIN dim_season ds ON b.season_id = ds.season_id
        WHERE b.player_id = ?${soFilter("b", includeSuperOver)}${extra}
        GROUP BY ds.start_year
        ORDER BY ds.start_year
    `,
    [playerId, ...params]
  );
  return rows.map((row) => ({
    season: String(toInt(row.season)),
    runs: toInt(row.runs),
  }));
}

async function seasonBowling(
  playerId: string,
  leagueId: string | null,
  includeSuperOver: boolean
): Promise<SeasonValue[]> {
  const [extra, params] = leagueExtra("b.league_id", leagueId);
  const rows = await query<{ season: unknown; wickets: unknown }>(
    `
        SELECT ds.start_year AS season, sum(b.wickets) AS wickets
        FROM v_bowling_innings b
        JOIN dim_season ds ON b.season_id = ds.season_id
        WHERE b.player_id = ?${soFilter("b", includeSuperOver)}${extra}
        GROUP BY ds.start_year
        ORDER BY ds.start_year
    `,
    [playerId, ...params]
  );
  return rows.map((row) => ({
    season: String(toInt(row.season)),
    wickets: toInt(row.wickets),
  }));
}

async function phaseBatting(
  playerId: string,
  leagueId: string | null,
  includeSuperOver: boolean
): Promise<{ Powerplay: number; Middle: number; Death: number }> {
  const [extra, params] = leagueExtra("league_id", leagueId);
  const so = includeSuperOver ? "" : " AND super_over = false";
  const rows = await query<{ phase: string; strike_rate: unknown }>(
    `
        SELECT phase,
               sum(runs) * 100.0 / nullif(sum(balls_faced), 0) AS strike_rate
        FROM fact_phase_batting
        WHERE player_id = ?${so}
          AND phase IN ('Powerplay', 'Middle', 'Death')${extra}
        GROUP BY phase
    `,
    [playerId, ...params]
  );
  const values: Record<string, number> = {};
  for (const row of rows) {
    values[row.phase] = pyRound(toFloat(row.strike_rate), 1);
  }
  return {
    Powerplay: values.Powerplay ?? 0.0,
    Middle: values.Middle ?? 0.0,
    Death: values.Death ?? 0.0,
  };
}

async function phaseBowling(
  playerId: string,
  leagueId: string | null,
  includeSuperOver: boolean
): Promise<{ Powerplay: number; Middle: number; Death: number }> {
  const [extra, params] = leagueExtra("league_id", leagueId);
  const so = includeSuperOver ? "" : " AND super_over = false";
  const rows = await query<{ phase: string; economy: unknown }>(
    `
        SELECT phase,
               sum(runs_conceded) * 6.0 / nullif(sum(legal_balls), 0) AS economy
        FROM fact_phase_bowling
        WHERE player_id = ?${so}
          AND phase IN ('Powerplay', 'Middle', 'Death')${extra}
        GROUP BY phase
    `,
    [playerId, ...params]
  );
  const values: Record<string, number> = {};
  for (const row of rows) {
    values[row.phase] = pyRound(toFloat(row.economy), 2);
  }
  return {
    Powerplay: values.Powerplay ?? 0.0,
    Middle: values.Middle ?? 0.0,
    Death: values.Death ?? 0.0,
  };
}

async function dismissals(
  playerId: string,
  leagueId: string | null,
  includeSuperOver: boolean
): Promise<Record<string, number>> {
  const [extra, params] = leagueExtra("b.league_id", leagueId);
  const rows = await query<{ dismissal_kind: string; n: unknown }>(
    `
        SELECT b.dismissal_kind, count(*) AS n
        FROM v_batting_innings b
        WHERE b.player_id = ? AND b.is_out = true AND b.dismissal_kind IS NOT NULL${soFilter(
          "b",
          includeSuperOver
        )}${extra}
        GROUP BY b.dismissal_kind
        ORDER BY n DESC
    `,
    [playerId, ...params]
  );
  const out: Record<string, number> = {};
  for (const row of rows) {
    const key =
      DISMISSAL_LABELS[row.dismissal_kind] ?? pyTitle(String(row.dismissal_kind));
    out[key] = toInt(row.n);
  }
  return out;
}

async function wicketTypes(
  playerId: string,
  leagueId: string | null,
  includeSuperOver: boolean
): Promise<Record<string, number>> {
  const [extra, params] = leagueExtra("w.league_id", leagueId);
  const rows = await query<{ wicket_kind: string; n: unknown }>(
    `
        SELECT w.wicket_kind, count(*) AS n
        FROM fact_wicket w
        WHERE w.bowler_id = ? AND w.is_bowler_wicket = true${soFilter(
          "w",
          includeSuperOver
        )}${extra}
        GROUP BY w.wicket_kind
        ORDER BY n DESC
    `,
    [playerId, ...params]
  );
  const out: Record<string, number> = {};
  for (const row of rows) {
    const key =
      DISMISSAL_LABELS[row.wicket_kind] ?? pyTitle(String(row.wicket_kind));
    out[key] = toInt(row.n);
  }
  return out;
}

async function recentBatting(
  playerId: string,
  leagueId: string | null,
  includeSuperOver: boolean
): Promise<RecentBatting[]> {
  const [extra, params] = leagueExtra("b.league_id", leagueId);
  const rows = await query<Row>(
    `
        SELECT b.opponent, b.runs, b.balls_faced, b.not_out, b.strike_rate,
               CASE WHEN b.decided_by = 'tie' THEN 'T'
                    WHEN b.winner IS NULL THEN 'NR'
                    WHEN b.winner = b.team THEN 'W' ELSE 'L' END AS result,
               b.venue, strftime(b.match_date, '%d %b %Y') AS date
        FROM v_batting_innings b
        WHERE b.player_id = ?${soFilter("b", includeSuperOver)}${extra}
        ORDER BY b.match_date DESC, b.match_id DESC
        LIMIT 5
    `,
    [playerId, ...params]
  );
  return rows.map((row) => ({
    opponent: row.opponent as string | null,
    runs: toInt(row.runs),
    balls: toInt(row.balls_faced),
    not_out: Boolean(row.not_out),
    sr: pyRound(toFloat(row.strike_rate), 1),
    result: String(row.result),
    venue: row.venue as string | null,
    date: String(row.date),
  }));
}

async function recentBowling(
  playerId: string,
  leagueId: string | null,
  includeSuperOver: boolean
): Promise<RecentBowling[]> {
  const [extra, params] = leagueExtra("b.league_id", leagueId);
  const rows = await query<Row>(
    `
        SELECT b.opponent, b.overs, b.runs_conceded, b.wickets, b.economy,
               CASE WHEN b.decided_by = 'tie' THEN 'T'
                    WHEN b.winner IS NULL THEN 'NR'
                    WHEN b.winner = b.team THEN 'W' ELSE 'L' END AS result,
               b.venue, strftime(b.match_date, '%d %b %Y') AS date
        FROM v_bowling_innings b
        WHERE b.player_id = ?${soFilter("b", includeSuperOver)}${extra}
        ORDER BY b.match_date DESC, b.match_id DESC
        LIMIT 5
    `,
    [playerId, ...params]
  );
  return rows.map((row) => ({
    opponent: row.opponent as string | null,
    overs: (row.overs as string | number | null) ?? null,
    runs: toInt(row.runs_conceded),
    wickets: toInt(row.wickets),
    economy: pyRound(toFloat(row.economy), 2),
    result: String(row.result),
    venue: row.venue as string | null,
    date: String(row.date),
  }));
}

/** One format slice of a player's career. */
async function formatProfile(
  playerId: string,
  formatName: string,
  includeSuperOver: boolean
): Promise<FormatSplit> {
  const leagueId = LEAGUE_FILTER[formatName] ?? null;
  const row =
    (leagueId === null
      ? await careerRow(playerId, includeSuperOver)
      : await leagueRow(playerId, leagueId, includeSuperOver)) ?? {};
  return {
    id: playerId,
    format: formatName,
    matches: toInt(row.matches),
    innings: toInt(row.batting_innings),
    runs: toInt(row.runs),
    average: pyRound(toFloat(row.average), 2),
    strike_rate: pyRound(toFloat(row.strike_rate), 2),
    fifties: toInt(row.fifties),
    hundreds: toInt(row.hundreds),
    high_score: scoreText(row.high_score),
    not_outs: toInt(row.not_outs),
    balls_faced: toInt(row.balls_faced),
    wickets: toInt(row.wickets),
    economy: pyRound(toFloat(row.economy), 2),
    bowling_average: pyRound(toFloat(row.bowling_average), 2),
    bowling_sr: pyRound(toFloat(row.bowling_strike_rate), 2),
    best_bowling: (row.best_bowling as string | null) || "—",
    catches: toInt(row.catches),
    stumpings: toInt(row.stumpings),
    run_outs: toInt(row.run_outs),
    season_runs: await seasonBatting(playerId, leagueId, includeSuperOver),
    season_wickets: await seasonBowling(playerId, leagueId, includeSuperOver),
    phase_sr: await phaseBatting(playerId, leagueId, includeSuperOver),
    phase_econ: await phaseBowling(playerId, leagueId, includeSuperOver),
    dismissals: await dismissals(playerId, leagueId, includeSuperOver),
    wicket_types: await wicketTypes(playerId, leagueId, includeSuperOver),
    recent: await recentBatting(playerId, leagueId, includeSuperOver),
    recent_bowling: await recentBowling(playerId, leagueId, includeSuperOver),
  };
}

/** Player summary + All-T20s base split + all format splits. */
export async function getPlayer(
  playerId: string | null,
  includeSuperOver = false
): Promise<PlayerProfile | null> {
  if (!playerId) return null;
  return memo(`player:${playerId}:${includeSuperOver}`, async () => {
    const sum = await summaryForId(playerId);
    if (!sum) return null;
    const splits: Record<string, FormatSplit> = {};
    for (const formatName of FORMATS) {
      splits[formatName] = await formatProfile(
        playerId,
        formatName,
        includeSuperOver
      );
    }
    const base = splits["All T20s"];
    return { ...sum, ...base, format_splits: splits } as PlayerProfile;
  });
}

/** Profile merged with one format split. */
export function getPlayerSplit(
  player: PlayerProfile,
  formatName = "All T20s"
): PlayerSplit {
  const split = player.format_splits?.[formatName];
  if (split) return { ...player, ...split, format: formatName };
  return { ...player, format: formatName };
}

/** Alias kept for UI convenience. */
export const getPlayerSplitFromProfile = getPlayerSplit;

/* ------------------------------------------------------------------ */
/* Player analytics: form curves, venue splits, matchups               */
/* ------------------------------------------------------------------ */

/** Cricket overs notation from legal balls (e.g. 15 balls → "2.3"). */
export function formatOvers(legalBalls: number): string {
  const balls = Math.max(0, Math.trunc(legalBalls));
  return `${Math.floor(balls / 6)}.${balls % 6}`;
}

/** Rounded ratio, or null when the denominator is zero. */
function ratioOrNull(numerator: number, denominator: number, digits = 2): number | null {
  return denominator > 0 ? pyRound(numerator / denominator, digits) : null;
}

const RESULT_SQL = (alias: string) => `
  CASE WHEN ${alias}.decided_by = 'tie' THEN 'T'
       WHEN ${alias}.winner IS NULL THEN 'NR'
       WHEN ${alias}.winner = ${alias}.team THEN 'W' ELSE 'L' END`;

// Cricsheet venue names sometimes carry the city as a suffix ("..., Bengaluru"
// vs "..., Bangalore"). Strip the suffix and fold common city aliases so a
// player's venue splits are not split across alias spellings.
const CITY_ALIASES: Record<string, string> = {
  bangalore: "bengaluru",
  bombay: "mumbai",
  madras: "chennai",
  calcutta: "kolkata",
};

function canonicalCity(city: string): string {
  const key = city.trim().toLowerCase();
  return CITY_ALIASES[key] ?? key;
}

function canonicalVenue(venue: string, city: string | null): string {
  const parts = venue
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length > 1 && city) {
    const last = canonicalCity(parts[parts.length - 1]);
    if (last === canonicalCity(city)) return parts.slice(0, -1).join(", ");
  }
  return venue.trim();
}

/** Chronological batting innings and bowling spells for rolling form curves. */
export async function getPlayerForm(
  playerId: string,
  formatName = "All T20s",
  includeSuperOver = false
): Promise<PlayerForm> {
  return memo(`player_form:${playerId}:${formatName}:${includeSuperOver}`, async () => {
    const leagueId = LEAGUE_FILTER[formatName] ?? null;
    const [batExtra, batParams] = leagueExtra("b.league_id", leagueId);
    const [bowlExtra, bowlParams] = leagueExtra("b.league_id", leagueId);

    const batRows = await query<Row>(
      `
        SELECT b.match_id, strftime(b.match_date, '%d %b %Y') AS date,
               b.opponent, b.venue, b.runs, b.balls_faced, b.fours, b.sixes,
               b.not_out, b.strike_rate,
               ${RESULT_SQL("b")} AS result
        FROM v_batting_innings b
        WHERE b.player_id = ?${soFilter("b", includeSuperOver)}${batExtra}
        ORDER BY b.match_date, b.match_id, b.innings_number
      `,
      [playerId, ...batParams]
    );
    const batting: FormBattingInnings[] = batRows.map((row) => ({
      match_id: String(row.match_id),
      date: String(row.date),
      opponent: row.opponent as string | null,
      venue: row.venue as string | null,
      result: String(row.result),
      runs: toInt(row.runs),
      balls: toInt(row.balls_faced),
      fours: toInt(row.fours),
      sixes: toInt(row.sixes),
      not_out: Boolean(row.not_out),
      strike_rate: pyRound(toFloat(row.strike_rate), 1),
    }));

    const bowlRows = await query<Row>(
      `
        SELECT b.match_id, strftime(b.match_date, '%d %b %Y') AS date,
               b.opponent, b.venue, b.wickets, b.runs_conceded, b.legal_balls,
               b.overs, b.economy,
               ${RESULT_SQL("b")} AS result
        FROM v_bowling_innings b
        WHERE b.player_id = ?${soFilter("b", includeSuperOver)}${bowlExtra}
        ORDER BY b.match_date, b.match_id, b.innings_number
      `,
      [playerId, ...bowlParams]
    );
    const bowling: FormBowlingSpell[] = bowlRows.map((row) => ({
      match_id: String(row.match_id),
      date: String(row.date),
      opponent: row.opponent as string | null,
      venue: row.venue as string | null,
      result: String(row.result),
      wickets: toInt(row.wickets),
      runs_conceded: toInt(row.runs_conceded),
      legal_balls: toInt(row.legal_balls),
      overs: String(row.overs ?? "0"),
      economy: pyRound(toFloat(row.economy), 2),
    }));

    return { format: formatName, batting, bowling };
  });
}

/** Batting and bowling splits at each venue for one format slice. */
export async function getPlayerVenueSplits(
  playerId: string,
  formatName = "All T20s",
  includeSuperOver = false
): Promise<PlayerVenueSplits> {
  return memo(`player_venues:${playerId}:${formatName}:${includeSuperOver}`, async () => {
    const leagueId = LEAGUE_FILTER[formatName] ?? null;
    const [batExtra, batParams] = leagueExtra("b.league_id", leagueId);
    const [bowlExtra, bowlParams] = leagueExtra("b.league_id", leagueId);

    const batRows = await query<Row>(
      `
        SELECT b.venue, max(b.city) AS city,
               count(*) AS innings, sum(b.runs) AS runs,
               sum(b.balls_faced) AS balls,
               count(*) FILTER (WHERE b.is_out) AS dismissals,
               max(b.runs) AS high_score,
               sum(b.fours) AS fours, sum(b.sixes) AS sixes
        FROM v_batting_innings b
        WHERE b.player_id = ? AND b.venue IS NOT NULL AND b.venue <> ''${soFilter(
          "b",
          includeSuperOver
        )}${batExtra}
        GROUP BY b.venue
        ORDER BY innings DESC, runs DESC, b.venue
      `,
      [playerId, ...batParams]
    );
    const battingByVenue = new Map<string, BattingVenueSplit>();
    for (const row of batRows) {
      const runs = toInt(row.runs);
      const balls = toInt(row.balls);
      const dismissals = toInt(row.dismissals);
      const venue = canonicalVenue(
        String(row.venue),
        (row.city as string | null) ?? null
      );
      const parts = {
        venue,
        city: (row.city as string | null) ?? null,
        innings: toInt(row.innings),
        runs,
        balls,
        dismissals,
        high_score: toInt(row.high_score),
        fours: toInt(row.fours),
        sixes: toInt(row.sixes),
      };
      const prev = battingByVenue.get(venue);
      if (!prev) {
        battingByVenue.set(venue, {
          ...parts,
          average: ratioOrNull(runs, dismissals),
          strike_rate: ratioOrNull(100 * runs, balls, 2) ?? 0,
        });
        continue;
      }
      const mergedRuns = prev.runs + runs;
      const mergedBalls = prev.balls + balls;
      const mergedDismissals = prev.dismissals + dismissals;
      battingByVenue.set(venue, {
        ...prev,
        city: prev.city ?? parts.city,
        innings: prev.innings + parts.innings,
        runs: mergedRuns,
        balls: mergedBalls,
        dismissals: mergedDismissals,
        average: ratioOrNull(mergedRuns, mergedDismissals),
        strike_rate: ratioOrNull(100 * mergedRuns, mergedBalls, 2) ?? 0,
        high_score: Math.max(prev.high_score, parts.high_score),
        fours: prev.fours + parts.fours,
        sixes: prev.sixes + parts.sixes,
      });
    }
    const batting = Array.from(battingByVenue.values()).sort(
      (a, b) =>
        b.innings - a.innings || b.runs - a.runs || a.venue.localeCompare(b.venue)
    );

    const bowlRows = await query<Row>(
      `
        SELECT b.venue, max(b.city) AS city,
               count(*) AS innings, sum(b.wickets) AS wickets,
               sum(b.runs_conceded) AS runs_conceded,
               sum(b.legal_balls) AS balls,
               sum(b.dot_balls) AS dots
        FROM v_bowling_innings b
        WHERE b.player_id = ? AND b.venue IS NOT NULL AND b.venue <> ''${soFilter(
          "b",
          includeSuperOver
        )}${bowlExtra}
        GROUP BY b.venue
        ORDER BY innings DESC, wickets DESC, b.venue
      `,
      [playerId, ...bowlParams]
    );
    const bowlingByVenue = new Map<string, BowlingVenueSplit>();
    for (const row of bowlRows) {
      const venue = canonicalVenue(
        String(row.venue),
        (row.city as string | null) ?? null
      );
      const parts = {
        venue,
        city: (row.city as string | null) ?? null,
        innings: toInt(row.innings),
        wickets: toInt(row.wickets),
        runs_conceded: toInt(row.runs_conceded),
        balls: toInt(row.balls),
        dots: toInt(row.dots),
      };
      const prev = bowlingByVenue.get(venue);
      if (!prev) {
        bowlingByVenue.set(venue, {
          ...parts,
          overs: formatOvers(parts.balls),
          economy: ratioOrNull(6 * parts.runs_conceded, parts.balls, 2) ?? 0,
          average: ratioOrNull(parts.runs_conceded, parts.wickets),
          strike_rate: ratioOrNull(parts.balls, parts.wickets),
        });
        continue;
      }
      const mergedWickets = prev.wickets + parts.wickets;
      const mergedRuns = prev.runs_conceded + parts.runs_conceded;
      const mergedBalls = prev.balls + parts.balls;
      bowlingByVenue.set(venue, {
        ...prev,
        city: prev.city ?? parts.city,
        innings: prev.innings + parts.innings,
        wickets: mergedWickets,
        runs_conceded: mergedRuns,
        balls: mergedBalls,
        dots: prev.dots + parts.dots,
        overs: formatOvers(mergedBalls),
        economy: ratioOrNull(6 * mergedRuns, mergedBalls, 2) ?? 0,
        average: ratioOrNull(mergedRuns, mergedWickets),
        strike_rate: ratioOrNull(mergedBalls, mergedWickets),
      });
    }
    const bowling = Array.from(bowlingByVenue.values()).sort(
      (a, b) =>
        b.innings - a.innings || b.wickets - a.wickets || a.venue.localeCompare(b.venue)
    );

    return { format: formatName, batting, bowling };
  });
}

function matchupRow(row: Row): MatchupRow {
  const balls = toInt(row.balls);
  const runs = toInt(row.runs);
  const wickets = toInt(row.wickets);
  return {
    id: String(row.id),
    name: String(row.name ?? "Unknown"),
    matches: toInt(row.matches),
    balls,
    runs,
    wickets,
    average: ratioOrNull(runs, wickets),
    strike_rate: ratioOrNull(100 * runs, balls),
    economy: ratioOrNull(6 * runs, balls, 2) ?? 0,
    dots: toInt(row.dots),
    fours: toInt(row.fours),
    sixes: toInt(row.sixes),
  };
}

/** Head-to-head batter-vs-bowler records plus splits by opponent team. */
export async function getPlayerMatchups(
  playerId: string,
  formatName = "All T20s",
  includeSuperOver = false
): Promise<PlayerMatchups> {
  return memo(`player_matchups:${playerId}:${formatName}:${includeSuperOver}`, async () => {
    const leagueId = LEAGUE_FILTER[formatName] ?? null;
    const [batExtra, batParams] = leagueExtra("b.league_id", leagueId);
    const [bowlExtra, bowlParams] = leagueExtra("b.league_id", leagueId);
    const [matchupExtra, matchupParams] = leagueExtra("m.league_id", leagueId);
    const matchupSo = includeSuperOver ? "" : " AND m.super_over = false";

    // Bowlers this player has faced as a batter. `runs` is runs off the bat.
    const vsBowlers = await query<Row>(
      `
        SELECT m.bowler_id AS id, any_value(m.bowler_name) AS name,
               sum(m.matches) AS matches, sum(m.balls) AS balls,
               sum(m.runs) AS runs, sum(m.wickets) AS wickets,
               sum(m.dots) AS dots, sum(m.fours) AS fours, sum(m.sixes) AS sixes
        FROM agg_matchup m
        WHERE m.batter_id = ?${matchupSo}${matchupExtra}
        GROUP BY m.bowler_id
        HAVING sum(m.balls) > 0
        ORDER BY balls DESC, runs DESC, id
        LIMIT 40
      `,
      [playerId, ...matchupParams]
    );

    // Batters this player has bowled to. Use legal balls / runs conceded so
    // economy, average and strike rate match official bowling figures.
    const vsBatters = await query<Row>(
      `
        SELECT m.batter_id AS id, any_value(m.batter_name) AS name,
               sum(m.matches) AS matches, sum(m.legal_balls) AS balls,
               sum(m.runs_conceded) AS runs, sum(m.wickets) AS wickets,
               sum(m.dots) AS dots, sum(m.fours) AS fours, sum(m.sixes) AS sixes
        FROM agg_matchup m
        WHERE m.bowler_id = ?${matchupSo}${matchupExtra}
        GROUP BY m.batter_id
        HAVING sum(m.legal_balls) > 0
        ORDER BY balls DESC, runs DESC, id
        LIMIT 40
      `,
      [playerId, ...matchupParams]
    );

    const oppBatRows = await query<Row>(
      `
        SELECT b.opponent, count(DISTINCT b.match_id) AS matches,
               count(*) AS innings, sum(b.runs) AS runs,
               sum(b.balls_faced) AS balls,
               count(*) FILTER (WHERE b.is_out) AS dismissals,
               max(b.runs) AS high_score
        FROM v_batting_innings b
        WHERE b.player_id = ? AND b.opponent IS NOT NULL${soFilter(
          "b",
          includeSuperOver
        )}${batExtra}
        GROUP BY b.opponent
        ORDER BY runs DESC, b.opponent
      `,
      [playerId, ...batParams]
    );
    const battingOpponents: OpponentBattingSplit[] = oppBatRows.map((row) => {
      const runs = toInt(row.runs);
      const balls = toInt(row.balls);
      const dismissals = toInt(row.dismissals);
      return {
        opponent: String(row.opponent),
        matches: toInt(row.matches),
        innings: toInt(row.innings),
        runs,
        balls,
        dismissals,
        average: ratioOrNull(runs, dismissals),
        strike_rate: ratioOrNull(100 * runs, balls, 2) ?? 0,
        high_score: toInt(row.high_score),
      };
    });

    const oppBowlRows = await query<Row>(
      `
        SELECT b.opponent, count(DISTINCT b.match_id) AS matches,
               count(*) AS innings, sum(b.wickets) AS wickets,
               sum(b.runs_conceded) AS runs_conceded,
               sum(b.legal_balls) AS balls
        FROM v_bowling_innings b
        WHERE b.player_id = ? AND b.opponent IS NOT NULL${soFilter(
          "b",
          includeSuperOver
        )}${bowlExtra}
        GROUP BY b.opponent
        ORDER BY wickets DESC, runs_conceded ASC, b.opponent
      `,
      [playerId, ...bowlParams]
    );
    const bowlingOpponents: OpponentBowlingSplit[] = oppBowlRows.map((row) => {
      const wickets = toInt(row.wickets);
      const runsConceded = toInt(row.runs_conceded);
      const balls = toInt(row.balls);
      return {
        opponent: String(row.opponent),
        matches: toInt(row.matches),
        innings: toInt(row.innings),
        wickets,
        runs_conceded: runsConceded,
        balls,
        overs: formatOvers(balls),
        economy: ratioOrNull(6 * runsConceded, balls, 2) ?? 0,
        average: ratioOrNull(runsConceded, wickets),
        strike_rate: ratioOrNull(balls, wickets),
      };
    });

    return {
      format: formatName,
      batting: vsBowlers.map((row) => {
        const mapped = matchupRow(row);
        // For batters, "economy" is not shown; keep SR based on balls faced.
        return { ...mapped, average: ratioOrNull(mapped.runs, mapped.wickets) };
      }),
      bowling: vsBatters.map((row) => {
        const mapped = matchupRow(row);
        // Bowling strike rate is balls per wicket, not runs per 100 balls.
        return {
          ...mapped,
          strike_rate: ratioOrNull(mapped.balls, mapped.wickets),
        };
      }),
      batting_opponents: battingOpponents,
      bowling_opponents: bowlingOpponents,
    };
  });
}

/* ------------------------------------------------------------------ */
/* Leaderboard                                                        */
/* ------------------------------------------------------------------ */

/** Leaderboard for Runs, Average, Strike rate or Wickets.
 * Unknown metric falls back to the Runs ordering (Python raises KeyError). */
export async function getLeaderboard(
  metric = "Runs",
  limit = 10
): Promise<LeaderboardRow[]> {
  return memo(`leaderboard:${metric}:${limit}`, async () => {
    let rows: Array<{ player_id: string; value: unknown }> = [];
    if (metric === "Wickets") {
      rows = await query(
        `
            SELECT player_id, player_name, wickets AS value
            FROM v_player_career
            WHERE bowling_innings >= 10
            ORDER BY wickets DESC, economy ASC
            LIMIT ?
        `,
        [limit]
      );
    } else {
      const order =
        (
          {
            Runs: "runs",
            Average: "average",
            "Strike rate": "strike_rate",
          } as Record<string, string>
        )[metric] ?? "runs";
      let threshold = "batting_innings >= 30";
      if (metric === "Strike rate") threshold += " AND runs >= 500";
      rows = await query(
        `
            SELECT player_id, player_name, ${order} AS value
            FROM v_player_career
            WHERE ${threshold} AND ${order} IS NOT NULL
            ORDER BY ${order} DESC
            LIMIT ?
        `,
        [limit]
      );
    }

    const index = new Map<string, PlayerSummary>();
    for (const player of await listPlayers()) index.set(player.id, player);
    const results: LeaderboardRow[] = [];
    for (const row of rows) {
      const s = index.get(row.player_id) ?? (await summaryForId(row.player_id));
      if (!s) continue;
      results.push({ ...s, value: pyRound(toFloat(row.value), 2) });
    }
    return results;
  });
}

/* ------------------------------------------------------------------ */
/* Teams                                                              */
/* ------------------------------------------------------------------ */

/** All teams ordered by matches. */
export async function listTeams(): Promise<TeamRow[]> {
  return memo("teams", () =>
    query<TeamRow>("SELECT * FROM v_team_summary ORDER BY matches DESC, team_id ASC")
  );
}

async function teamAliases(teamId: string): Promise<string[]> {
  const rows = await query<{ team: string }>(
    `
        SELECT DISTINCT team FROM (
            SELECT team1 AS team FROM fact_match WHERE team1_id = ?
            UNION
            SELECT team2 AS team FROM fact_match WHERE team2_id = ?
        )
        ORDER BY 1
    `,
    [teamId, teamId]
  );
  return rows.map((row) => row.team);
}

/** Team summary + top batters/bowlers + recent matches. */
export async function getTeam(teamId: string): Promise<TeamDetail | null> {
  return memo(`team:${teamId}`, async () => {
    const teamSummary = await queryOne<Row>(
      "SELECT * FROM v_team_summary WHERE team_id = ?",
      [teamId]
    );
    if (!teamSummary) return null;
    const name = String(teamSummary.team);
    let aliases = await teamAliases(teamId);
    if (aliases.length === 0) aliases = [name];
    const marks = aliases.map(() => "?").join(", ");

    const topBatters = await query<TeamDetail["top_batters"][number]>(
      `
        SELECT player_id, player_name, count(*) AS innings,
               sum(runs) AS runs, sum(balls_faced) AS balls,
               sum(CASE WHEN is_out THEN 1 ELSE 0 END) AS dismissals,
               max(runs) AS high_score
        FROM v_batting_innings
        WHERE team IN (${marks}) AND super_over = false
        GROUP BY player_id, player_name
        ORDER BY runs DESC
        LIMIT 8
      `,
      aliases
    );
    const topBowlers = await query<TeamDetail["top_bowlers"][number]>(
      `
        SELECT player_id, bowler_name AS player_name, count(*) AS innings,
               sum(wickets) AS wickets, sum(runs_conceded) AS runs_conceded,
               sum(legal_balls) AS balls
        FROM v_bowling_innings
        WHERE team IN (${marks}) AND super_over = false
        GROUP BY player_id, bowler_name
        ORDER BY wickets DESC
        LIMIT 8
      `,
      aliases
    );
    const recent = await query<TeamDetail["recent"][number]>(
      `
        SELECT v.match_id, v.match_date, v.competition, v.team1, v.team2, v.winner,
               v.team1_runs, v.team1_wickets, v.team1_overs,
               v.team2_runs, v.team2_wickets, v.team2_overs, v.super_over, v.outcome_type
        FROM v_match_summary v
        JOIN fact_match fm USING (match_id)
        WHERE fm.team1_id = ? OR fm.team2_id = ?
        ORDER BY v.match_date DESC, v.match_id DESC
        LIMIT 8
      `,
      [teamId, teamId]
    );
    return {
      ...(teamSummary as unknown as TeamRow),
      top_batters: topBatters,
      top_bowlers: topBowlers,
      recent,
    } as TeamDetail;
  });
}

/* ------------------------------------------------------------------ */
/* Matches                                                            */
/* ------------------------------------------------------------------ */

/** Matches with league filter + ILIKE search, newest first. */
export async function listMatches(
  league: string | null = null,
  queryText = "",
  limit = 40
): Promise<MatchListRow[]> {
  return memo(`matches:${league ?? ""}:${queryText}:${limit}`, async () => {
    const where: string[] = [];
    const params: unknown[] = [];
    if (league) {
      where.push("fm.league_id = ?");
      params.push(league);
    }
    const q = (queryText || "").trim();
    if (q) {
      where.push(
        "(v.team1 ILIKE ? OR v.team2 ILIKE ? OR v.competition ILIKE ? OR v.venue ILIKE ?)"
      );
      params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
    }
    const clause = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
    return query<MatchListRow>(
      `
        SELECT v.*, fm.league_id, fm.toss_winner, fm.toss_decision, fm.scheduled_overs
        FROM v_match_summary v
        JOIN fact_match fm USING (match_id)
        ${clause}
        ORDER BY v.match_date DESC, v.match_id DESC
        LIMIT ?
      `,
      [...params, limit]
    );
  });
}

/**
 * Home "Latest now" carousel: the newest match plus the top innings, best
 * bowling and busiest competition in the 30 days leading up to that match.
 * Anchoring the window to the newest match keeps the widget meaningful even
 * when the snapshot is read months later.
 */
export async function getLatestHighlights(): Promise<LatestHighlights> {
  return memo("latest-highlights", async () => {
    const latest = await query<LatestMatchRow>(
      `
        SELECT v.*, fm.league_id, fm.toss_winner, fm.toss_decision,
               fm.scheduled_overs, fm.player_of_match_id
        FROM v_match_summary v
        JOIN fact_match fm USING (match_id)
        ORDER BY v.match_date DESC, v.match_id DESC
        LIMIT 3
      `
    );
    const anchorRaw =
      latest.length > 0 ? String(latest[0].match_date ?? "").slice(0, 10) : "";
    const anchorDate = new Date(`${anchorRaw}T00:00:00Z`);
    if (!anchorRaw || Number.isNaN(anchorDate.getTime())) {
      return {
        latest,
        batting: [],
        bowling: [],
        competition: null,
        window_start: null,
      };
    }
    anchorDate.setUTCDate(anchorDate.getUTCDate() - 30);
    const windowStart = anchorDate.toISOString().slice(0, 10);

    const [batting, bowling, competitions] = await Promise.all([
      query<LatestBattingHighlight>(
        `
          SELECT pm.player_id, pm.player_name, pm.team, pm.opponent,
                 pm.runs, pm.balls_faced, pm.fours, pm.sixes, pm.is_out,
                 pm.match_id, pm.match_date, pm.competition,
                 fm.team1, fm.team2, fm.winner
          FROM fact_player_match pm
          JOIN fact_match fm USING (match_id)
          WHERE pm.batting_innings > 0
            AND pm.match_date >= CAST(? AS DATE)
            AND pm.match_date <= CAST(? AS DATE)
            AND pm.runs > 0 AND pm.balls_faced > 0
          ORDER BY pm.runs DESC, pm.balls_faced ASC, pm.match_date DESC
          LIMIT 1
        `,
        [windowStart, anchorRaw]
      ),
      query<LatestBowlingHighlight>(
        `
          SELECT pm.player_id, pm.player_name, pm.team, pm.opponent,
                 pm.wickets, pm.runs_conceded, pm.legal_balls, pm.maidens,
                 pm.match_id, pm.match_date, pm.competition,
                 fm.team1, fm.team2, fm.winner
          FROM fact_player_match pm
          JOIN fact_match fm USING (match_id)
          WHERE pm.bowling_innings > 0 AND pm.wickets > 0
            AND pm.match_date >= CAST(? AS DATE)
            AND pm.match_date <= CAST(? AS DATE)
          ORDER BY pm.wickets DESC, pm.runs_conceded ASC, pm.legal_balls ASC,
                   pm.match_date DESC
          LIMIT 1
        `,
        [windowStart, anchorRaw]
      ),
      query<LatestCompetition>(
        `
          SELECT fm.competition, count(*) AS matches,
                 min(fm.match_date) AS start_date, max(fm.match_date) AS end_date
          FROM fact_match fm
          WHERE fm.match_date >= CAST(? AS DATE)
            AND fm.match_date <= CAST(? AS DATE)
            AND fm.competition IS NOT NULL
          GROUP BY fm.competition
          ORDER BY matches DESC, end_date DESC
          LIMIT 1
        `,
        [windowStart, anchorRaw]
      ),
    ]);

    return {
      latest,
      batting,
      bowling,
      competition: competitions[0] ?? null,
      window_start: windowStart,
    };
  });
}

/** Scorecard with wickets (pre-joined in fact_wicket parquet) and
 * partnerships (precomputed v_match_partnerships). */
export async function getMatch(matchId: string): Promise<MatchDetail | null> {
  return memo(`match:${matchId}`, async () => {
    const matchSummary = await queryOne<Row>(
      `
        SELECT v.*, fm.league_id, fm.toss_winner, fm.toss_decision,
               fm.scheduled_overs, fm.innings_count
        FROM v_match_summary v
        JOIN fact_match fm USING (match_id)
        WHERE v.match_id = ?
      `,
      [matchId]
    );
    if (!matchSummary) return null;

    const innings = await query<InningsRow>(
      "SELECT * FROM fact_innings WHERE match_id = ? ORDER BY innings_number",
      [matchId]
    );
    const batting = await query<MatchDetail["batting"][number]>(
      `SELECT * FROM v_batting_innings WHERE match_id = ? ORDER BY innings_number, batting_position, player_name`,
      [matchId]
    );
    const bowling = await query<MatchDetail["bowling"][number]>(
      `SELECT * FROM v_bowling_innings WHERE match_id = ? ORDER BY innings_number, bowler_name`,
      [matchId]
    );
    const wickets = await query<MatchDetail["wickets"][number]>(
      `
        SELECT w.innings_number, w.wicket_seq, w.over_number, w.ball_in_over,
               w.player_out_id, w.player_out_name, w.wicket_kind,
               w.fielder_1_name, w.bowler_name,
               w.innings_runs_after, w.innings_wickets_after
        FROM fact_wicket w
        WHERE w.match_id = ? AND w.team_wicket = true
        ORDER BY w.innings_number, w.over_number, w.ball_in_over, w.delivery_id
      `,
      [matchId]
    );
    const partnerships = await query<MatchDetail["partnerships"][number]>(
      `
        SELECT innings_number, wicket_no, p1_id, p1_name, p2_id, p2_name,
               runs, balls
        FROM v_match_partnerships
        WHERE match_id = ?
        ORDER BY innings_number, wicket_no
      `,
      [matchId]
    );
    const players = await query<MatchDetail["players"][number]>(
      `
        SELECT team, player_id, player_name
        FROM fact_player_match
        WHERE match_id = ?
        GROUP BY team, player_id, player_name
        ORDER BY team, player_name
      `,
      [matchId]
    );
    return {
      ...(matchSummary as unknown as MatchListRow),
      innings,
      batting,
      bowling,
      wickets,
      partnerships,
      players,
    } as MatchDetail;
  });
}

/* ------------------------------------------------------------------ */
/* Tournaments                                                        */
/* ------------------------------------------------------------------ */

function tournamentWhere(
  tournament: TournamentPreset,
  alias = "fm"
): [string, unknown[]] {
  if (tournament.competition) {
    return [
      `${alias}.competition = ? AND ${alias}.season = ?`,
      [tournament.competition, tournament.season],
    ];
  }
  return [
    `${alias}.league_id = ? AND ${alias}.season = ?`,
    [tournament.league_id as string, tournament.season],
  ];
}

/** Curated tournament presets that actually have matches. */
export async function listTournaments(): Promise<TournamentSummary[]> {
  return memo("tournaments", async () => {
    const available: TournamentSummary[] = [];
    for (const tournament of TOURNAMENTS) {
      const [clause, params] = tournamentWhere(tournament);
      const row = await queryOne<Row>(
        `
            SELECT count(*) AS matches, min(match_date) AS start_date, max(match_date) AS end_date
            FROM fact_match fm
            WHERE ${clause}
        `,
        params
      );
      const matches = toInt(row?.matches);
      if (matches) {
        available.push({
          ...tournament,
          matches,
          start_date: (row?.start_date as string | null) ?? null,
          end_date: (row?.end_date as string | null) ?? null,
        });
      }
    }
    return available;
  });
}

/** Tournament scoring, outcomes, standings, venues, phases and matches.
 * Phases come from the pre-aggregated agg_match_phase snapshot. */
export async function getTournament(
  key: string
): Promise<TournamentDetail | null> {
  return memo(`tournament:${key}`, async () => {
    const tournament = TOURNAMENT_BY_KEY[key];
    if (!tournament) return null;
    const [clause, params] = tournamentWhere(tournament);

    const summaryRow =
      (await queryOne<Row>(
        `
        SELECT count(*) AS matches,
               min(fm.match_date) AS start_date,
               max(fm.match_date) AS end_date,
               sum(fm.total_deliveries) AS deliveries
        FROM fact_match fm
        WHERE ${clause}
      `,
        params
      )) ?? {};

    const teamsRow =
      (await queryOne<Row>(
        `
        WITH sides AS (
            SELECT team1 AS team FROM fact_match fm WHERE ${clause}
            UNION
            SELECT team2 AS team FROM fact_match fm WHERE ${clause}
        )
        SELECT count(*) AS teams FROM sides
      `,
        [...params, ...params]
      )) ?? {};

    const scoringRow =
      (await queryOne<Row>(
        `
        SELECT sum(i.runs) AS runs,
               sum(i.wickets) AS wickets,
               avg(CASE WHEN i.innings_number = 1 THEN i.runs END) AS avg_first,
               avg(i.runs) AS avg_innings,
               max(i.runs) AS high_total,
               count(*) FILTER (WHERE i.runs >= 180) AS scores_180,
               count(*) AS innings
        FROM fact_innings i
        JOIN fact_match fm USING (match_id)
        WHERE ${clause} AND i.super_over = false
      `,
        params
      )) ?? {};

    const highRow = await queryOne<Row>(
      `
        SELECT i.batting_team, i.runs, i.wickets, fm.match_date, fm.team1, fm.team2
        FROM fact_innings i
        JOIN fact_match fm USING (match_id)
        WHERE ${clause} AND i.super_over = false
        ORDER BY i.runs DESC, i.wickets ASC
        LIMIT 1
      `,
      params
    );

    const outcomeRow =
      (await queryOne<Row>(
        `
        WITH second AS (
            SELECT match_id, batting_team
            FROM fact_innings
            WHERE innings_number = 2 AND super_over = false
        )
        SELECT count(*) FILTER (WHERE fm.winner IS NOT NULL) AS decided,
               count(*) FILTER (WHERE fm.winner = s.batting_team) AS chase_wins,
               count(*) FILTER (WHERE fm.winner = fm.toss_winner) AS toss_wins
        FROM fact_match fm
        LEFT JOIN second s USING (match_id)
        WHERE ${clause}
      `,
        params
      )) ?? {};

    const standings = await query<StandingRow>(
      `
        WITH sides AS (
            SELECT team1 AS team, winner, outcome_type
            FROM fact_match fm
            WHERE ${clause}
            UNION ALL
            SELECT team2 AS team, winner, outcome_type
            FROM fact_match fm
            WHERE ${clause}
        )
        SELECT team,
               count(*) AS matches,
               count(*) FILTER (WHERE winner = team) AS wins,
               count(*) FILTER (WHERE winner IS NOT NULL AND winner <> team) AS losses,
               count(*) FILTER (WHERE winner IS NULL AND outcome_type = 'tie') AS ties,
               count(*) FILTER (WHERE winner IS NULL AND coalesce(outcome_type, '') <> 'tie') AS no_results
        FROM sides
        GROUP BY team
        ORDER BY wins DESC, team
      `,
      [...params, ...params]
    );
    for (const row of standings) {
      const decided = toInt(row.matches) - toInt(row.no_results);
      row.win_pct = decided ? (100.0 * toInt(row.wins)) / decided : 0.0;
    }
    standings.sort(
      (a, b) =>
        b.win_pct - a.win_pct ||
        toInt(b.wins) - toInt(a.wins) ||
        (a.team < b.team ? -1 : a.team > b.team ? 1 : 0)
    );

    const topBatters = await query<Row>(
      `
        SELECT b.player_id, b.player_name,
               count(*) AS innings,
               sum(b.runs) AS runs,
               sum(b.balls_faced) AS balls,
               count(*) FILTER (WHERE b.is_out) AS outs,
               max(b.runs) AS high_score
        FROM v_batting_innings b
        JOIN fact_match fm USING (match_id)
        WHERE ${clause} AND b.super_over = false
        GROUP BY b.player_id, b.player_name
        ORDER BY runs DESC, b.player_name
        LIMIT 8
      `,
      params
    );
    for (const row of topBatters) {
      const outs = toInt(row.outs);
      const balls = toInt(row.balls);
      row.average = outs ? toInt(row.runs) / outs : toInt(row.runs);
      row.strike_rate = balls ? (100.0 * toInt(row.runs)) / balls : 0.0;
    }

    const topBowlers = await query<Row>(
      `
        SELECT b.player_id, b.bowler_name AS player_name,
               count(*) AS innings,
               sum(b.wickets) AS wickets,
               sum(b.runs_conceded) AS runs_conceded,
               sum(b.legal_balls) AS balls
        FROM v_bowling_innings b
        JOIN fact_match fm USING (match_id)
        WHERE ${clause} AND b.super_over = false
        GROUP BY b.player_id, b.bowler_name
        ORDER BY wickets DESC, runs_conceded ASC
        LIMIT 8
      `,
      params
    );
    for (const row of topBowlers) {
      const wickets = toInt(row.wickets);
      const balls = toInt(row.balls);
      const runsConceded = toInt(row.runs_conceded);
      row.economy = balls ? (6.0 * runsConceded) / balls : 0.0;
      row.average = wickets ? runsConceded / wickets : 0.0;
      row.strike_rate = wickets ? balls / wickets : 0.0;
    }

    const venues = await query<Row>(
      `
        WITH second AS (
            SELECT match_id, batting_team
            FROM fact_innings
            WHERE innings_number = 2 AND super_over = false
        ),
        results AS (
            SELECT fm.venue, fm.match_id, fm.winner, s.batting_team
            FROM fact_match fm
            LEFT JOIN second s USING (match_id)
            WHERE ${clause}
              AND fm.venue IS NOT NULL AND fm.venue <> ''
        ),
        scores AS (
            SELECT fm.venue,
                   avg(CASE WHEN i.innings_number = 1 THEN i.runs END) AS avg_first,
                   avg(i.runs) AS avg_innings
            FROM fact_match fm
            JOIN fact_innings i USING (match_id)
            WHERE ${clause} AND i.super_over = false
              AND fm.venue IS NOT NULL AND fm.venue <> ''
            GROUP BY fm.venue
        ),
        results_agg AS (
            SELECT venue,
                   count(*) AS matches,
                   count(*) FILTER (WHERE winner IS NOT NULL) AS decided,
                   count(*) FILTER (WHERE winner = batting_team) AS chases
            FROM results
            GROUP BY venue
        )
        SELECT r.venue, r.matches, r.decided, r.chases,
               round(100.0 * r.chases / nullif(r.decided, 0), 1) AS chase_pct,
               round(s.avg_first, 1) AS avg_first,
               round(s.avg_innings, 1) AS avg_innings
        FROM results_agg r
        JOIN scores s USING (venue)
        WHERE r.matches >= 3
        ORDER BY s.avg_first DESC, r.matches DESC
      `,
      [...params, ...params]
    );

    // Read the pre-aggregated agg_match_phase snapshot (super_over = false
    // baked in at export time).
    const phases = await query<PhaseRow>(
      `
        SELECT phase,
               sum(runs) AS runs,
               sum(balls) AS balls,
               sum(wickets) AS wickets,
               sum(boundaries) AS boundaries,
               sum(dots) AS dots
        FROM agg_match_phase fm
        WHERE ${clause}
        GROUP BY phase
      `,
      params
    );
    for (const row of phases) {
      const balls = toInt(row.balls);
      row.run_rate = balls ? (6.0 * toInt(row.runs)) / balls : 0.0;
      row.boundary_pct = balls ? (100.0 * toInt(row.boundaries)) / balls : 0.0;
      row.dot_pct = balls ? (100.0 * toInt(row.dots)) / balls : 0.0;
    }
    const phaseOrder: Record<string, number> = {
      Powerplay: 0,
      Middle: 1,
      Death: 2,
    };
    phases.sort(
      (a, b) => (phaseOrder[a.phase] ?? 9) - (phaseOrder[b.phase] ?? 9)
    );

    const matchesList = await query<Row>(
      `
        SELECT v.match_id, v.match_date, v.team1, v.team2, v.winner,
               v.outcome_type, v.decided_by, v.win_by_runs, v.win_by_wickets,
               v.team1_runs, v.team1_wickets, v.team2_runs, v.team2_wickets,
               v.venue, v.city, v.player_of_match, v.super_over
        FROM v_match_summary v
        JOIN fact_match fm USING (match_id)
        WHERE ${clause}
        ORDER BY v.match_date DESC, v.match_id DESC
      `,
      params
    );

    const decided = toInt(outcomeRow.decided);
    const chaseWins = toInt(outcomeRow.chase_wins);
    const tossWins = toInt(outcomeRow.toss_wins);
    return {
      ...tournament,
      matches: toInt(summaryRow.matches),
      teams: toInt(teamsRow.teams),
      deliveries: toInt(summaryRow.deliveries),
      runs: toInt(scoringRow.runs),
      wickets: toInt(scoringRow.wickets),
      innings: toInt(scoringRow.innings),
      avg_first: toFloat(scoringRow.avg_first),
      avg_innings: toFloat(scoringRow.avg_innings),
      high_total: (highRow ?? {}) as TournamentDetail["high_total"],
      scores_180: toInt(scoringRow.scores_180),
      decided,
      chase_wins: chaseWins,
      chase_pct: decided ? (100.0 * chaseWins) / decided : 0.0,
      toss_wins: tossWins,
      toss_pct: decided ? (100.0 * tossWins) / decided : 0.0,
      start_date: (summaryRow.start_date as string | null) ?? null,
      end_date: (summaryRow.end_date as string | null) ?? null,
      top_batters: topBatters as unknown as TournamentDetail["top_batters"],
      top_bowlers: topBowlers as unknown as TournamentDetail["top_bowlers"],
      standings,
      venues: venues as unknown as TournamentDetail["venues"],
      phases,
      matches_list: matchesList as unknown as TournamentDetail["matches_list"],
    } as TournamentDetail;
  });
}

/* ------------------------------------------------------------------ */
/* Status                                                             */
/* ------------------------------------------------------------------ */

/** Data status without any local filesystem path (web-safe). */
export async function dataStatus(): Promise<DataStatus> {
  return memo("status", async () => {
    let meta: Partial<DataStatus> & Record<string, unknown>;
    try {
      const res = await fetch("/data/meta.json");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      meta = (await res.json()) as Partial<DataStatus>;
    } catch (err) {
      throw new Error(
        `Could not load /data/meta.json — run web/scripts/export_web_data.py ` +
          `to regenerate the data snapshots. Cause: ${
            err instanceof Error ? err.message : String(err)
          }`
      );
    }
    return {
      mode: "database",
      players: toInt(meta.players),
      matches: toInt(meta.matches),
      deliveries: toInt(meta.deliveries),
      db_exists: meta.db_exists !== false,
    } satisfies DataStatus;
  });
}

/** All data comes from the database snapshots — never demo data. */
export function isDemo(): false {
  return false;
}
