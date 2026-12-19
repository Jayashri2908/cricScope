/** Shared constants for competitions, leagues, metrics and tournament presets. */

export const FORMATS = [
  "All T20s",
  "Internationals",
  "IPL",
  "BBL",
  "CPL",
  "SA20",
  "ILT20",
] as const;

export type FormatName = (typeof FORMATS)[number];

export const LEAGUE_FILTER: Record<string, string | null> = {
  "All T20s": null,
  Internationals: "t20i_male",
  IPL: "ipl",
  BBL: "bbl",
  CPL: "cpl",
  SA20: "sa20",
  ILT20: "ilt20",
};

export const LEAGUE_LABELS: Record<string, string> = {
  t20i_male: "T20I",
  ipl: "IPL",
  bbl: "BBL",
  cpl: "CPL",
  sa20: "SA20",
  ilt20: "ILT20",
};

export const LEADERBOARD_METRICS: Record<
  string,
  { key: string; label: string; mode: "batting" | "bowling" }
> = {
  Runs: { key: "runs", label: "Runs", mode: "batting" },
  Average: { key: "average", label: "Batting average", mode: "batting" },
  "Strike rate": { key: "strike_rate", label: "Strike rate", mode: "batting" },
  Wickets: { key: "wickets", label: "Wickets", mode: "bowling" },
};

/** Curated tournament presets. Competition + season is more reliable than season
 * alone because a World Cup season can span two calendar years (e.g. 2025/26). */
export interface TournamentPreset {
  key: string;
  label: string;
  short: string;
  competition?: string;
  league_id?: string;
  season: string;
  kind: string;
}

export const TOURNAMENTS: TournamentPreset[] = [
  {
    key: "wc-2026",
    label: "T20 World Cup 2026",
    short: "WC 2026",
    competition: "ICC Men's T20 World Cup",
    season: "2025/26",
    kind: "International",
  },
  {
    key: "wc-2024",
    label: "T20 World Cup 2024",
    short: "WC 2024",
    competition: "ICC Men's T20 World Cup",
    season: "2024",
    kind: "International",
  },
  {
    key: "ipl-2026",
    label: "IPL 2026",
    short: "IPL 2026",
    league_id: "ipl",
    season: "2026",
    kind: "League",
  },
  {
    key: "ipl-2025",
    label: "IPL 2025",
    short: "IPL 2025",
    league_id: "ipl",
    season: "2025",
    kind: "League",
  },
  {
    key: "ipl-2024",
    label: "IPL 2024",
    short: "IPL 2024",
    league_id: "ipl",
    season: "2024",
    kind: "League",
  },
  {
    key: "bbl-2026",
    label: "BBL 2025/26",
    short: "BBL 2026",
    league_id: "bbl",
    season: "2025/26",
    kind: "League",
  },
  {
    key: "cpl-2026",
    label: "CPL 2026",
    short: "CPL 2026",
    league_id: "cpl",
    season: "2026",
    kind: "League",
  },
  {
    key: "sa20-2026",
    label: "SA20 2025/26",
    short: "SA20 2026",
    league_id: "sa20",
    season: "2025/26",
    kind: "League",
  },
  {
    key: "ilt20-2026",
    label: "ILT20 2025/26",
    short: "ILT20 2026",
    league_id: "ilt20",
    season: "2025/26",
    kind: "League",
  },
];

export const TOURNAMENT_BY_KEY: Record<string, TournamentPreset> =
  Object.fromEntries(TOURNAMENTS.map((tournament) => [tournament.key, tournament]));

/** Editorial metadata for well-known players. Cricsheet has no biography table,
 * so country/role labels are curated here and inferred from career stats for
 * everyone else. */
export interface PlayerMeta {
  country?: string;
  team?: string;
  role?: string;
  kind?: string;
  batting?: string;
  bowling?: string;
  age?: number;
  born?: string;
  name?: string;
  country_code?: string;
  /** Well-known shirt number; only set when confidently known. */
  shirtNumber?: number;
}

export const PLAYER_META: Record<string, PlayerMeta> = {
  ba607b88: {
    country: "India", team: "Royal Challengers Bengaluru", role: "Top-order batter",
    kind: "batting", batting: "Right-handed", bowling: "Right-arm medium",
    age: 37, born: "5 Nov 1988", shirtNumber: 18,
  },
  "740742ef": {
    country: "India", team: "Mumbai Indians", role: "Opening batter",
    kind: "batting", batting: "Right-handed", bowling: "Right-arm offbreak",
    age: 39, born: "30 Apr 1987", shirtNumber: 45,
  },
  "462411b3": {
    country: "India", team: "Mumbai Indians", role: "Fast bowler",
    kind: "bowling", batting: "Right-handed", bowling: "Right-arm fast",
    age: 33, born: "6 Dec 1993", shirtNumber: 93,
  },
  "5f547c8b": {
    country: "Afghanistan", team: "Gujarat Titans", role: "All-rounder",
    kind: "allrounder", batting: "Right-handed", bowling: "Right-arm legbreak",
    age: 27, born: "20 Sep 1998", shirtNumber: 19,
  },
  "8a75e999": {
    country: "Pakistan", team: "Pakistan", role: "Top-order batter",
    kind: "batting", batting: "Right-handed", bowling: "Right-arm offbreak",
    age: 31, born: "15 Oct 1994", shirtNumber: 56,
  },
  "235c2bb6": {
    country: "South Africa", team: "Sunrisers Hyderabad", role: "Wicketkeeper batter",
    kind: "batting", batting: "Right-handed", bowling: "Right-arm medium",
    age: 34, born: "30 Jul 1991",
  },
  "99b75528": {
    country: "England", team: "Rajasthan Royals", role: "Wicketkeeper batter",
    kind: "batting", batting: "Right-handed", bowling: "Right-arm medium",
    age: 35, born: "21 Sep 1990",
  },
  dcce6f09: {
    country: "Australia", team: "Delhi Capitals", role: "Opening batter",
    kind: "batting", batting: "Left-handed", bowling: "Right-arm legbreak",
    age: 39, born: "27 Oct 1986", shirtNumber: 31,
  },
  b681e71e: {
    country: "Australia", team: "Royal Challengers Bengaluru", role: "All-rounder",
    kind: "allrounder", batting: "Right-handed", bowling: "Right-arm offbreak",
    age: 37, born: "14 Oct 1988", shirtNumber: 32,
  },
  bbd41817: {
    country: "West Indies", team: "Kolkata Knight Riders", role: "All-rounder",
    kind: "allrounder", batting: "Right-handed", bowling: "Right-arm fast",
    age: 37, born: "29 Apr 1988", shirtNumber: 12,
  },
  "9d430b40": {
    country: "West Indies", team: "Kolkata Knight Riders", role: "All-rounder",
    kind: "allrounder", batting: "Left-handed", bowling: "Right-arm offbreak",
    age: 37, born: "26 May 1988",
  },
  "45a7e761": {
    country: "Pakistan", team: "Pakistan", role: "Fast bowler",
    kind: "bowling", batting: "Left-handed", bowling: "Left-arm fast",
    age: 31, born: "6 Apr 1994",
  },
  "2f26ac1a": {
    country: "Pakistan", team: "Pakistan", role: "Wicketkeeper batter",
    kind: "batting", batting: "Right-handed", bowling: "Right-arm medium",
    age: 33, born: "1 Jun 1992",
  },
  d027ba9f: {
    country: "New Zealand", team: "Sunrisers Hyderabad", role: "Top-order batter",
    kind: "batting", batting: "Right-handed", bowling: "Right-arm offbreak",
    age: 35, born: "8 Aug 1990", shirtNumber: 22,
  },
  "30a45b23": {
    country: "Australia", team: "Australia", role: "Top-order batter",
    kind: "batting", batting: "Right-handed", bowling: "Right-arm legbreak",
    age: 36, born: "2 Jun 1989", shirtNumber: 49,
  },
  b4b99816: {
    country: "India", team: "Gujarat Titans", role: "Opening batter",
    kind: "batting", batting: "Right-handed", bowling: "Right-arm offbreak",
    age: 26, born: "8 Sep 1999",
  },
  "6c19c6e5": {
    country: "India", team: "Rajasthan Royals", role: "Opening batter",
    kind: "batting", batting: "Left-handed", bowling: "Right-arm offbreak",
    age: 24, born: "28 Dec 2001",
  },
  "45a43fe2": {
    country: "India", team: "Chennai Super Kings", role: "Opening batter",
    kind: "batting", batting: "Right-handed", bowling: "Right-arm offbreak",
    age: 28, born: "31 Jan 1997",
  },
  a4cc73aa: {
    country: "India", team: "Rajasthan Royals", role: "Wicketkeeper batter",
    kind: "batting", batting: "Right-handed", bowling: "Right-arm medium",
    age: 31, born: "11 Nov 1994",
  },
  b17e2f24: {
    country: "India", team: "Lucknow Super Giants", role: "Wicketkeeper batter",
    kind: "batting", batting: "Right-handed", bowling: "Right-arm medium",
    age: 33, born: "18 Apr 1992", shirtNumber: 1,
  },
  fe93fd9d: {
    country: "India", team: "Chennai Super Kings", role: "All-rounder",
    kind: "allrounder", batting: "Left-handed", bowling: "Left-arm orthodox",
    age: 37, born: "6 Dec 1988", shirtNumber: 8,
  },
  "57ee1fde": {
    country: "India", team: "Rajasthan Royals", role: "Legbreak bowler",
    kind: "bowling", batting: "Right-handed", bowling: "Right-arm legbreak",
    age: 35, born: "25 Jul 1990",
  },
  a818c1be: {
    country: "New Zealand", team: "Mumbai Indians", role: "Fast bowler",
    kind: "bowling", batting: "Right-handed", bowling: "Left-arm fast",
    age: 36, born: "22 Jul 1989",
  },
  "3fb19989": {
    country: "Australia", team: "Kolkata Knight Riders", role: "Fast bowler",
    kind: "bowling", batting: "Left-handed", bowling: "Left-arm fast",
    age: 36, born: "30 Jan 1990", shirtNumber: 56,
  },
  ded9240e: {
    country: "Australia", team: "Sunrisers Hyderabad", role: "Fast bowler",
    kind: "bowling", batting: "Right-handed", bowling: "Right-arm fast",
    age: 33, born: "8 May 1993", shirtNumber: 30,
  },
};

export const PLAYER_NAMES: Record<string, string> = {
  ba607b88: "Virat Kohli",
  "740742ef": "Rohit Sharma",
  "462411b3": "Jasprit Bumrah",
  "5f547c8b": "Rashid Khan",
  "8a75e999": "Babar Azam",
  "235c2bb6": "Heinrich Klaasen",
  "99b75528": "Jos Buttler",
  dcce6f09: "David Warner",
  b681e71e: "Glenn Maxwell",
  bbd41817: "Andre Russell",
  "9d430b40": "Sunil Narine",
  "45a7e761": "Shaheen Shah Afridi",
  "2f26ac1a": "Mohammad Rizwan",
  d027ba9f: "Kane Williamson",
  "30a45b23": "Steve Smith",
  b4b99816: "Shubman Gill",
  "6c19c6e5": "Yashasvi Jaiswal",
  "45a43fe2": "Ruturaj Gaikwad",
  a4cc73aa: "Sanju Samson",
  b17e2f24: "KL Rahul",
  fe93fd9d: "Ravindra Jadeja",
  "57ee1fde": "Yuzvendra Chahal",
  a818c1be: "Trent Boult",
  "3fb19989": "Mitchell Starc",
  ded9240e: "Pat Cummins",
  "4a8a2e3b": "MS Dhoni",
  f29185a1: "Abhishek Sharma",
  "0a476045": "Shikhar Dhawan",
  "271f83cd": "Suryakumar Yadav",
  "1dc12ab9": "Suresh Raina",
  db584dad: "Chris Gayle",
};

/** Dismissal and bowling wicket labels. */
export const DISMISSAL_LABELS: Record<string, string> = {
  caught: "Caught",
  bowled: "Bowled",
  lbw: "LBW",
  "run out": "Run out",
  "caught and bowled": "C & B",
  stumped: "Stumped",
  "hit wicket": "Hit wicket",
  "obstructing the field": "Obstructing",
  "retired out": "Retired out",
};
