/**
 * Shared types + normaliser for the live-score feed.
 *
 * Upstream is CricketData.org (CricAPI). The API key lives only in the
 * `/api/live` route handler; this module is shared by that server route and
 * the client component that renders the match cards.
 */

export type LiveTeam = {
  name: string;
  short: string;
  img: string | null;
};

export type LiveInnings = {
  runs: number;
  wickets: number;
  overs: number | null;
  inning: string;
};

export type LiveMatch = {
  id: string;
  name: string;
  matchType: string;
  /** Display label for the format badge ("T20", "ODI", …). */
  format: string;
  status: string;
  venue: string;
  date: string;
  dateTimeGMT: string;
  teams: LiveTeam[];
  scores: LiveInnings[];
};

export type LivePayload = {
  ok: true;
  updatedAt: string;
  /** Recommended seconds until the next upstream refresh. */
  ttl: number;
  live: LiveMatch[];
  recent: LiveMatch[];
};

export type LiveErrorPayload = { ok: false; error: string };
export type LiveResponse = LivePayload | LiveErrorPayload;

const FORMAT_LABELS: Record<string, string> = {
  t20: "T20",
  t20i: "T20I",
  t10: "T10",
  odi: "ODI",
  test: "Test",
  fc: "First-class",
  lista: "List A",
};

const TYPE_ORDER: Record<string, number> = {
  t20: 0,
  t20i: 0,
  t10: 1,
  odi: 2,
  test: 3,
};

const RECENT_LIMIT = 6;

export function formatLabel(matchType: string): string {
  const key = matchType.trim().toLowerCase();
  return FORMAT_LABELS[key] ?? (key ? key.toUpperCase() : "Cricket");
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function normaliseMatch(raw: unknown): LiveMatch | null {
  const row = asRecord(raw);
  if (!row) return null;
  const id = asString(row.id);
  if (!id) return null;

  const rawTeams = Array.isArray(row.teams) ? row.teams : [];
  const teamInfo = Array.isArray(row.teamInfo) ? row.teamInfo : [];
  const infoByName = new Map<string, Record<string, unknown>>();
  for (const entry of teamInfo) {
    const info = asRecord(entry);
    if (info && typeof info.name === "string") infoByName.set(info.name, info);
  }
  const teams: LiveTeam[] = rawTeams
    .filter((name): name is string => typeof name === "string" && name.length > 0)
    .map((name) => {
      const info = infoByName.get(name);
      return {
        name,
        short: asString(info?.shortname) || name,
        img: typeof info?.img === "string" && info.img.startsWith("https://") ? info.img : null,
      };
    });
  if (teams.length === 0) return null;

  const scores: LiveInnings[] = (Array.isArray(row.score) ? row.score : [])
    .map((entry) => {
      const s = asRecord(entry);
      if (!s) return null;
      const runs = asNumber(s.r);
      if (runs === null) return null;
      return {
        runs,
        wickets: asNumber(s.w) ?? 0,
        overs: asNumber(s.o),
        inning: asString(s.inning),
      };
    })
    .filter((entry): entry is LiveInnings => entry !== null);

  const matchType = asString(row.matchType).toLowerCase();
  return {
    id,
    name: asString(row.name),
    matchType,
    format: formatLabel(matchType),
    status: asString(row.status),
    venue: asString(row.venue),
    date: asString(row.date),
    dateTimeGMT: asString(row.dateTimeGMT),
    teams,
    scores,
  };
}

/**
 * Turn the raw CricAPI `data` array into live + recently finished lists.
 * Live matches list T20 competitions first (CricScope's focus), then the rest
 * in provider order; recent results are newest first, capped at six.
 */
export function normaliseUpstream(
  data: unknown,
  ttl: number,
): { ttl: number; live: LiveMatch[]; recent: LiveMatch[] } | null {
  if (!Array.isArray(data)) return null;
  const live: LiveMatch[] = [];
  const recent: LiveMatch[] = [];
  for (const raw of data) {
    const row = asRecord(raw);
    const match = normaliseMatch(raw);
    if (!row || !match) continue;
    if (row.matchEnded === true) recent.push(match);
    else if (row.matchStarted === true) live.push(match);
  }
  live.sort((a, b) => (TYPE_ORDER[a.matchType] ?? 9) - (TYPE_ORDER[b.matchType] ?? 9));
  recent.sort((a, b) => b.dateTimeGMT.localeCompare(a.dateTimeGMT));
  return { ttl, live, recent: recent.slice(0, RECENT_LIMIT) };
}

function normaliseName(value: string): string {
  return value.trim().toLowerCase();
}

/**
 * Group innings scorelines by team. Provider innings labels start with the
 * batting team's name (sometimes with odd casing or a comma), so match each
 * innings to the longest team-name / short-name prefix that fits.
 */
export function teamScoreLines(match: LiveMatch): Map<string, string[]> {
  const byTeam = new Map<string, string[]>();
  for (const team of match.teams) byTeam.set(team.name, []);

  for (const innings of match.scores) {
    const label = normaliseName(innings.inning);
    if (!label) continue;
    let best: LiveTeam | null = null;
    let bestLength = 0;
    for (const team of match.teams) {
      for (const candidate of [team.name, team.short]) {
        const prefix = normaliseName(candidate);
        if (prefix && label.startsWith(prefix) && prefix.length > bestLength) {
          best = team;
          bestLength = prefix.length;
        }
      }
    }
    if (!best) continue;
    const wickets = innings.wickets >= 10 ? "" : `/${innings.wickets}`;
    const overs = innings.overs !== null ? ` (${innings.overs})` : "";
    byTeam.get(best.name)?.push(`${innings.runs}${wickets}${overs}`);
  }
  return byTeam;
}
