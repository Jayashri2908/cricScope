/** Response types for the data API. All keys are snake_case. */

export type Row = Record<string, unknown>;

/** Player summary card. */
export interface PlayerSummary {
  id: string;
  name: string;
  country: string | null;
  country_code: string;
  team: string | null;
  role: string;
  kind: string;
  batting: string;
  bowling: string;
  age: number | null;
  born: string;
  matches: number;
  runs: number;
  wickets: number;
  stumpings: number;
}

export interface SeasonValue {
  season: string;
  runs?: number;
  wickets?: number;
}

export interface PhaseRates {
  Powerplay: number;
  Middle: number;
  Death: number;
}

export interface RecentBatting {
  opponent: string | null;
  runs: number;
  balls: number;
  not_out: boolean;
  sr: number;
  result: string;
  venue: string | null;
  date: string;
}

export interface RecentBowling {
  opponent: string | null;
  overs: string | number | null;
  runs: number;
  wickets: number;
  economy: number;
  result: string;
  venue: string | null;
  date: string;
}

/** Per-format career split. */
export interface FormatSplit {
  id: string;
  format: string;
  matches: number;
  innings: number;
  runs: number;
  average: number;
  strike_rate: number;
  fifties: number;
  hundreds: number;
  high_score: string;
  not_outs: number;
  balls_faced: number;
  wickets: number;
  economy: number;
  bowling_average: number;
  bowling_sr: number;
  best_bowling: string;
  catches: number;
  stumpings: number;
  run_outs: number;
  season_runs: SeasonValue[];
  season_wickets: SeasonValue[];
  phase_sr: PhaseRates;
  phase_econ: PhaseRates;
  dismissals: Record<string, number>;
  wicket_types: Record<string, number>;
  recent: RecentBatting[];
  recent_bowling: RecentBowling[];
}

/** Chronological innings / spells for the player form curves. */
export interface FormBattingInnings {
  match_id: string;
  date: string;
  opponent: string | null;
  venue: string | null;
  result: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  not_out: boolean;
  strike_rate: number;
}

export interface FormBowlingSpell {
  match_id: string;
  date: string;
  opponent: string | null;
  venue: string | null;
  result: string;
  wickets: number;
  runs_conceded: number;
  legal_balls: number;
  overs: string;
  economy: number;
}

export interface PlayerForm {
  format: string;
  batting: FormBattingInnings[];
  bowling: FormBowlingSpell[];
}

/** Batting / bowling splits at each venue. */
export interface BattingVenueSplit {
  venue: string;
  city: string | null;
  innings: number;
  runs: number;
  balls: number;
  dismissals: number;
  average: number | null;
  strike_rate: number;
  high_score: number;
  fours: number;
  sixes: number;
}

export interface BowlingVenueSplit {
  venue: string;
  city: string | null;
  innings: number;
  wickets: number;
  runs_conceded: number;
  balls: number;
  overs: string;
  economy: number;
  average: number | null;
  strike_rate: number | null;
  dots: number;
}

export interface PlayerVenueSplits {
  format: string;
  batting: BattingVenueSplit[];
  bowling: BowlingVenueSplit[];
}

/** Batter-vs-bowler head-to-head row. In the batting view `balls` are balls
 * faced and `runs` are runs off the bat; in the bowling view `balls` are legal
 * balls bowled, `runs` are runs conceded and `wickets` are bowler wickets.
 * `strike_rate` is runs per 100 balls for batters, balls per wicket for bowlers. */
export interface MatchupRow {
  id: string;
  name: string;
  matches: number;
  balls: number;
  runs: number;
  wickets: number;
  average: number | null;
  strike_rate: number | null;
  economy: number;
  dots: number;
  fours: number;
  sixes: number;
}

export interface OpponentBattingSplit {
  opponent: string;
  matches: number;
  innings: number;
  runs: number;
  balls: number;
  dismissals: number;
  average: number | null;
  strike_rate: number;
  high_score: number;
}

export interface OpponentBowlingSplit {
  opponent: string;
  matches: number;
  innings: number;
  wickets: number;
  runs_conceded: number;
  balls: number;
  overs: string;
  economy: number;
  average: number | null;
  strike_rate: number | null;
}

export interface PlayerMatchups {
  format: string;
  /** Head-to-head against bowlers (when the player bats). */
  batting: MatchupRow[];
  /** Head-to-head against batters (when the player bowls). */
  bowling: MatchupRow[];
  batting_opponents: OpponentBattingSplit[];
  bowling_opponents: OpponentBowlingSplit[];
}

/** get_player() = PlayerSummary + base FormatSplit + format_splits map. */
export type PlayerProfile = PlayerSummary &
  FormatSplit & {
    format_splits: Record<string, FormatSplit>;
  };

/** get_player_split() output: profile merged with one format split. */
export type PlayerSplit = PlayerProfile & { format: string };

/** get_leaderboard() row: summary + metric value. */
export type LeaderboardRow = PlayerSummary & { value: number };

export interface TeamRow {
  team_id: string;
  team: string;
  matches: number;
  wins: number;
  losses: number;
  ties: number;
  no_results: number;
  win_percentage: number;
}

export interface TeamBattingRow {
  player_id: string;
  player_name: string;
  innings: number;
  runs: number;
  balls: number;
  dismissals: number;
  high_score: number;
}

export interface TeamBowlingRow {
  player_id: string;
  player_name: string;
  innings: number;
  wickets: number;
  runs_conceded: number;
  balls: number;
}

export interface TeamRecentMatch {
  match_id: string;
  match_date: string;
  competition: string | null;
  team1: string;
  team2: string;
  winner: string | null;
  team1_runs: number | null;
  team1_wickets: number | null;
  team1_overs: number | null;
  team2_runs: number | null;
  team2_wickets: number | null;
  team2_overs: number | null;
  super_over: boolean;
  outcome_type: string | null;
}

export type TeamDetail = TeamRow & {
  top_batters: TeamBattingRow[];
  top_bowlers: TeamBowlingRow[];
  recent: TeamRecentMatch[];
};

/** v_match_summary columns + fact_match extras selected by list_matches/get_match. */
export interface MatchListRow {
  match_id: string;
  match_date: string;
  season: string | null;
  competition: string | null;
  stage: string | null;
  venue: string | null;
  city: string | null;
  team1: string;
  team2: string;
  winner: string | null;
  outcome_type: string | null;
  decided_by: string | null;
  win_by_runs: number | null;
  win_by_wickets: number | null;
  method: string | null;
  super_over: boolean;
  player_of_match: string | null;
  team1_runs: number | null;
  team1_wickets: number | null;
  team1_overs: number | null;
  team2_runs: number | null;
  team2_wickets: number | null;
  team2_overs: number | null;
  league_id: string | null;
  toss_winner: string | null;
  toss_decision: string | null;
  scheduled_overs: number | null;
}

export interface InningsRow extends Row {
  match_id: string;
  innings_number: number;
}

export interface BattingRow extends Row {
  match_id: string;
  innings_number: number;
  player_id: string;
  player_name: string;
}

export interface BowlingRow extends Row {
  match_id: string;
  innings_number: number;
  player_id: string;
}

export interface WicketRow {
  innings_number: number;
  wicket_seq: number;
  over_number: number;
  ball_in_over: number;
  player_out_id: string | null;
  player_out_name: string | null;
  wicket_kind: string | null;
  fielder_1_name: string | null;
  bowler_name: string | null;
  innings_runs_after: number | null;
  innings_wickets_after: number | null;
}

export interface PartnershipRow {
  innings_number: number;
  wicket_no: number;
  p1_id: string;
  p1_name: string;
  p2_id: string;
  p2_name: string;
  runs: number;
  balls: number;
}

export interface MatchPlayerRow {
  team: string;
  player_id: string;
  player_name: string;
}

export type MatchDetail = MatchListRow & {
  innings_count: number | null;
  innings: InningsRow[];
  batting: BattingRow[];
  bowling: BowlingRow[];
  wickets: WicketRow[];
  partnerships: PartnershipRow[];
  players: MatchPlayerRow[];
};

export type TournamentSummary = import("./constants").TournamentPreset & {
  matches: number;
  start_date: string | null;
  end_date: string | null;
};

export interface TournamentHighTotal {
  batting_team: string;
  runs: number;
  wickets: number;
  match_date: string | null;
  team1: string;
  team2: string;
}

export interface TournamentBattingRow {
  player_id: string;
  player_name: string;
  innings: number;
  runs: number;
  balls: number;
  outs: number;
  high_score: number;
  average: number;
  strike_rate: number;
}

export interface TournamentBowlingRow {
  player_id: string;
  player_name: string;
  innings: number;
  wickets: number;
  runs_conceded: number;
  balls: number;
  economy: number;
  average: number;
  strike_rate: number;
}

export interface StandingRow {
  team: string;
  matches: number;
  wins: number;
  losses: number;
  ties: number;
  no_results: number;
  win_pct: number;
}

export interface VenueRow {
  venue: string;
  matches: number;
  decided: number;
  chases: number;
  chase_pct: number | null;
  avg_first: number | null;
  avg_innings: number | null;
}

export interface PhaseRow {
  phase: string;
  runs: number;
  balls: number;
  wickets: number;
  boundaries: number;
  dots: number;
  run_rate: number;
  boundary_pct: number;
  dot_pct: number;
}

export interface TournamentMatchRow {
  match_id: string;
  match_date: string;
  team1: string;
  team2: string;
  winner: string | null;
  outcome_type: string | null;
  decided_by: string | null;
  win_by_runs: number | null;
  win_by_wickets: number | null;
  team1_runs: number | null;
  team1_wickets: number | null;
  team2_runs: number | null;
  team2_wickets: number | null;
  venue: string | null;
  city: string | null;
  player_of_match: string | null;
  super_over: boolean;
}

export type TournamentDetail = TournamentSummary & {
  teams: number;
  deliveries: number;
  runs: number;
  wickets: number;
  innings: number;
  avg_first: number;
  avg_innings: number;
  high_total: TournamentHighTotal | Record<string, never>;
  scores_180: number;
  decided: number;
  chase_wins: number;
  chase_pct: number;
  toss_wins: number;
  toss_pct: number;
  top_batters: TournamentBattingRow[];
  top_bowlers: TournamentBowlingRow[];
  standings: StandingRow[];
  venues: VenueRow[];
  phases: PhaseRow[];
  matches_list: TournamentMatchRow[];
};

/** data_status() without the local db_path (web-safe meta.json). */
export interface DataStatus {
  mode: "database";
  players: number;
  matches: number;
  deliveries: number;
  db_exists: boolean;
}

/** Newest match with the Player of the Match id resolved for profile links. */
export interface LatestMatchRow extends MatchListRow {
  player_of_match_id: string | null;
}

/** Highest-scoring innings in the latest 30-day window. */
export interface LatestBattingHighlight {
  player_id: string;
  player_name: string;
  team: string | null;
  opponent: string | null;
  runs: number;
  balls_faced: number;
  fours: number;
  sixes: number;
  is_out: boolean;
  match_id: string;
  match_date: string;
  competition: string | null;
  team1: string;
  team2: string;
  winner: string | null;
}

/** Best bowling figures in the latest 30-day window. */
export interface LatestBowlingHighlight {
  player_id: string;
  player_name: string;
  team: string | null;
  opponent: string | null;
  wickets: number;
  runs_conceded: number;
  legal_balls: number;
  maidens: number;
  match_id: string;
  match_date: string;
  competition: string | null;
  team1: string;
  team2: string;
  winner: string | null;
}

/** Competition with the most matches in the latest 30-day window. */
export interface LatestCompetition {
  competition: string;
  matches: number;
  start_date: string;
  end_date: string;
}

/** Home "Latest now" carousel payload. */
export interface LatestHighlights {
  latest: LatestMatchRow[];
  batting: LatestBattingHighlight[];
  bowling: LatestBowlingHighlight[];
  competition: LatestCompetition | null;
  window_start: string | null;
}
