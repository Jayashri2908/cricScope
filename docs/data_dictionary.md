# Data dictionary — Cricsheet facts and analytics layer

Outputs live in `data/interim/` and are gitignored. They are rebuilt from
Cricsheet JSON with `python -m pipeline.parse`.

All IDs are Cricsheet IDs. Display names in the facts are Cricsheet scorecard
names; `dim_player` carries the fuller register name.

## `fact_match`

One row per match.

| Column | Type | Meaning |
|---|---|---|
| `match_id` | string | Cricsheet match ID (JSON filename stem) |
| `source` | string | Competition key (`t20i_male`, `ipl`, `bbl`, `cpl`, `sa20`, `ilt20`) |
| `competition` | string | `info.event.name`, or `Unknown` |
| `stage` | string | `info.event.stage` (Final, Semi Final, Qualifier 1, etc.) |
| `event_match_number` | int | `info.event.match_number` when present |
| `match_type_number` | int | Cricsheet's overall T20I number when present |
| `match_type` | string | Always `T20` in this snapshot |
| `team_type` | string | `international` or `club` |
| `gender` | string | `male` |
| `season` | string | Cricsheet season label, e.g. `2024`, `2025/26` |
| `match_date` | date | First date in `info.dates` |
| `end_date` | date | Last date in `info.dates` |
| `date_count` | int | Number of dates listed |
| `venue` | string | Raw Cricsheet venue name |
| `city` | string | Raw city |
| `venue_id` | string | Cricsheet venue registry ID |
| `team1`, `team2` | string | Teams in `info.teams` order |
| `toss_winner` | string | Toss winner |
| `toss_decision` | string | `bat` or `field` |
| `winner` | string | Match winner; includes Super Over / bowl-out winner |
| `outcome_type` | string | `win`, `tie`, `no_result`, `unknown` |
| `decided_by` | string | `runs`, `wickets`, `super_over`, `bowl_out`, `awarded`, `tie`, `no_result` |
| `win_by_runs` | int | Run margin, when applicable |
| `win_by_wickets` | int | Wicket margin, when applicable |
| `method` | string | DLS / other method, when present |
| `super_over` | bool | Match included at least one Super Over |
| `player_of_match` | string | Scorecard name |
| `player_of_match_id` | string | Cricsheet player ID |
| `scheduled_overs` | int | `info.overs` |
| `balls_per_over` | int | Normally 6 |
| `innings_count` | int | Innings records, including Super Over innings |
| `total_runs` | int | Sum of all innings, including Super Over |
| `total_wickets` | int | Team wickets, excluding retired hurt/not out |
| `total_legal_balls` | int | Legal balls, excluding wides/no-balls |
| `total_deliveries` | int | All delivery records |
| `has_missing_info` | bool | `info.missing` was present |
| `missing_fields` | string | Pipe-separated missing fields |
| `league_id` | string | Competition key (same as `source`) |
| `season_id` | string | Normalised season label (`2016-17` for split seasons) |
| `date_key` | int | `YYYYMMDD` key into `dim_date` |
| `team1_id`, `team2_id` | string | Canonical team IDs (`dim_team`) |
| `winner_id`, `toss_winner_id` | string | Canonical team IDs, NULL when not applicable |

## `fact_innings`

One row per innings, including Super Over innings.

| Column | Meaning |
|---|---|
| `match_id`, `innings_number` | Match and 1-based innings order |
| `batting_team`, `bowling_team` | Teams |
| `super_over` | Innings belongs to a Super Over |
| `runs`, `wickets` | Innings total and team wickets |
| `legal_balls`, `overs` | Legal balls and `overs` display (`20.0`) |
| `extras`, `wides`, `noballs`, `byes`, `legbyes`, `penalty` | Extras breakdown |
| `fours`, `sixes` | Batter boundaries (overthrows excluded) |
| `dot_balls` | Legal balls with zero total runs |
| `target_runs`, `target_overs` | Chase target when present |
| `league_id`, `season_id`, `date_key`, `match_date` | Match context copied from `fact_match` |
| `batting_team_id`, `bowling_team_id` | Canonical team IDs (`dim_team`) |

## `fact_delivery`

One row per delivery.

| Column | Meaning |
|---|---|
| `delivery_id` | Stable unique ID: `match-innings-sequence` |
| `match_id`, `source`, `innings_number` | Keys |
| `batting_team`, `bowling_team`, `super_over` | Context |
| `over_number` | 1-based over |
| `ball_in_over` | Position in the over, including illegal balls |
| `legal_ball_number` | Cumulative legal balls after this delivery |
| `actual_delivery` | Cricsheet's original `over.ball` string |
| `phase` | `Powerplay` (overs 1-6), `Middle` (7-15), `Death` (16-20), `Super Over` |
| `batter_id`, `batter_name` | Striker |
| `bowler_id`, `bowler_name` | Bowler |
| `non_striker_id`, `non_striker_name` | Non-striker |
| `runs_batter` | Runs credited to the batter |
| `runs_extras` | All extras on the delivery |
| `runs_total` | Total runs on the delivery |
| `bowler_runs` | Batter runs + wides + no-balls; excludes byes, leg-byes and penalties |
| `extras_*` | Wides, no-balls, byes, leg-byes, penalties |
| `is_legal_ball` | Not a wide and not a no-ball |
| `is_ball_faced` | Not a wide (no-balls count as balls faced) |
| `is_boundary` | Batter scored 4 or 6 and it was a true boundary |
| `is_four`, `is_six` | Boundary type |
| `is_dot_ball` | Legal ball with zero total runs |
| `is_wicket`, `wicket_count` | Wicket(s) on the delivery |
| `innings_runs_after`, `innings_wickets_after` | Running innings score after the delivery |

## `fact_wicket`

One row per wicket record, so a delivery with two wickets produces two rows.

| Column | Meaning |
|---|---|
| `match_id`, `innings_number`, `delivery_id`, `wicket_seq` | Keys |
| `over_number`, `ball_in_over` | Location |
| `batter_id`, `batter_name` | Striker on the delivery |
| `bowler_id`, `bowler_name` | Bowler |
| `player_out_id`, `player_out_name` | Dismissed player |
| `wicket_kind` | `caught`, `bowled`, `lbw`, `run out`, `stumped`, `caught and bowled`, `hit wicket`, `retired hurt`, etc. |
| `is_bowler_wicket` | True for bowled, caught, lbw, stumped, hit wicket, caught and bowled |
| `fielder_1_*` … `fielder_3_*` | Named fielders in source order |
| `fielder_count` | Number of fielder records |
| `team_wicket` | False for retired hurt/not out |
| `super_over` | Wicket in a Super Over |

Fielding rules:

- **Catch:** credited to fielder 1 for `caught`; to the bowler for `caught and bowled`.
- **Stumping:** credited to fielder 1.
- **Run-out:** fielder 1 is the primary run-out; fielders 2-3 are assists.
- Substitute-only fielder records have no name/ID and are not credited.

## `dim_player`

Built from `people.csv`.

| Column | Meaning |
|---|---|
| `player_id` | Cricsheet identifier |
| `name` | Register name (falls back to `unique_name`) |
| `unique_name` | Cricsheet unique name |
| `cricinfo_id` | ESPNcricinfo key, when present |
| `cricbuzz_id` | Cricbuzz key, when present |
| `display_name` | Presentation name used by the app |

## Phase 3 analytics layer

Built by `python -m pipeline.aggregate` into `data/processed/t20.duckdb`.
The same tables are exported as Parquet to `powerbi/marts/`.

### Dimensions

| Table | Grain |
|---|---|
| `dim_player` | one row per Cricsheet player |
| `dim_team` | one row per canonical team, with aliases folded in |
| `dim_league` | six competitions: `t20i_male`, `ipl`, `bbl`, `cpl`, `sa20`, `ilt20` |
| `dim_season` | one row per season; split seasons use four-digit `end_year` |
| `dim_venue` | one row per Cricsheet venue ID |
| `dim_date` | one row per calendar date in the data |
| `dim_phase` | Powerplay, Middle, Death, Super Over |
| `dim_dismissal` | dismissal kind plus bowler/team/fielder credit flags |

### Facts

| Table | Grain | Key measures |
|---|---|---|
| `fact_match` | match | teams, toss, winner, margin, method, totals |
| `fact_innings` | match × innings | runs, wickets, legal balls, extras, boundaries |
| `fact_batting_innings` | match × innings × batter | runs, balls, 4s/6s, SR, dismissal |
| `fact_bowling_innings` | match × innings × bowler | wickets, runs conceded, economy, maidens |
| `fact_fielding_innings` | match × innings × fielder | catches, stumpings, run-outs, assists |
| `fact_player_match` | match × player | combined batting/bowling/fielding line |
| `fact_team_match` | match × team (two rows per match) | result, toss, runs/wickets/balls for and against |
| `fact_phase_batting` | match × innings × batter × phase | runs, balls, SR |
| `fact_phase_bowling` | match × innings × bowler × phase | runs, wickets, economy |

### `fact_team_match`

One row per team per match (exactly two rows per match, derived from
`fact_match.team1_id`/`team2_id`), so abandoned and awarded matches still
produce a row for both sides. Batting figures come from non-Super-Over
innings only; the side that did not bat has NULL `runs_for`, `wickets_for` and
`balls_for`.

| Column | Meaning |
|---|---|
| `match_id`, `match_date`, `date_key`, `league_id`, `season_id` | Match keys |
| `venue_id`, `venue`, `city` | Match context |
| `team1`, `team2`, `toss_winner`, `toss_decision` | Match context |
| `winner`, `outcome_type`, `decided_by`, `super_over` | Match context |
| `team`, `team_id`, `opponent`, `opponent_id` | This row's side and the other side (IDs from `dim_team`) |
| `result` | `W`, `L`, `T` or `NR` (result falls back to `NR` when a win has no `winner_id`) |
| `won` | True only when `result = 'W'` |
| `toss_won` | True when this team won the toss |
| `runs_for`, `wickets_for`, `balls_for` | This team's non-Super-Over batting totals |
| `runs_against`, `wickets_against`, `balls_against` | Opponent's non-Super-Over batting totals |

### Serving views

- career: `v_player_career`, `v_player_career_by_league`,
  `v_player_career_by_season`, `v_player_career_by_opponent`,
  `v_player_career_by_venue`; opt-in Super Over variants
  `v_player_career_with_super_over` and
  `v_player_career_by_league_with_super_over`
- profile: `v_player_dismissals`, `v_player_phase_batting`,
  `v_player_phase_bowling` (regulation only, `NOT super_over`)
- match and team: `v_match_summary`, `v_team_summary`
- leaderboards: `v_leaderboard_batting`, `v_leaderboard_bowling`
- innings detail: `v_batting_innings`, `v_bowling_innings`

Career views exclude Super Over innings by default: match counts, wins and
player-of-the-match awards come from `fact_player_match`, while batting,
bowling and fielding totals are aggregated from the per-innings facts with
`NOT super_over` (so a player's regulation innings in a Super Over match still
count). The `*_with_super_over` views include every innings and power the
"Include Super Over stats" toggle on the Player Profile page. Leaderboards and the
per-season, per-opponent and per-venue splits are regulation-only.

`v_team_summary` reports `ties` separately from `no_results`; `win_percentage` is
wins / matches.

### Player Profile signal cards

The three signal cards on the Player Profile are computed in the web app from
`getPlayerForm` and the selected format split (including the Super Over toggle scope).
They are analytical reads, not new warehouse columns.

- **Signal mode:** batters use batting; bowlers use bowling; all-rounders use batting when
  they have a batting innings in scope, otherwise bowling. If the preferred sample is empty
  the other mode is used when available.
- **Form pulse (0–100):** compare the last 10 innings (or spells) with the career baseline
  from every innings (or spell) in the same scope.
  - Batting: volume = runs per innings, rate = strike rate.
  - Bowling: volume = wickets per spell, rate = economy (lower is better).
  - Each component scores `50 + 50 × clamp((recent − career) / max(|career|, floor), −1, 1)`,
    using `floor = 1` for batting and `max(career wickets/spell, 0.5)` for bowling volume;
    economy uses `floor = 1` and inverts the sign.
  - Score = `round(0.6 × volume + 0.4 × rate)`. 60+ = above career pace, 40 or below =
    below career pace.
- **Milestone watch:** next boundary after the current format total — every 1,000 runs for
  batting or every 25 wickets for bowling. Progress = `(total − previous boundary) / step`.
  With zero wickets this yields next 25 (0 → 25).
- **Phase edge:** best phase by edge against the phase radar benchmarks. Batting
  benchmarks are 130 SR (powerplay), 130 (middle), 150 (death); bowling benchmarks are 7.5
  economy (powerplay), 7.5 (middle), 8.5 (death). Batting edge = `SR − benchmark`; bowling
  edge = `benchmark − economy`, so lower economy is better. Phases with no sample (0) are
  skipped.

### Analytics tab displays

The Form, Venues and Matchups tabs read their headline strip (`InsightHeader`) and cards
directly from the existing `getPlayerForm`, `getPlayerVenueSplits` and `getPlayerMatchups`
rows in the selected format and Super Over scope. No new warehouse columns are added.

- **Form insight:** batting reads the shown range of innings (Last 20, Last 40 or All):
  peak innings = highest `runs`; best rolling SR = highest non-null `rollingRate`.
  Bowling reads the shown range of spells: best spell = highest `wickets`; best rolling
  econ = lowest non-null `rollingRate`. The rolling window is 10 innings/spells.
- **Venue insight:** top ground = venue with the highest total runs (batting) or wickets
  (bowling) across all venue splits; the "here" figure is that venue's `runs` or `wickets`
  and its innings count. The next seven grounds are charted in descending order.
- **Matchup insight:** most-faced bowler = opposing bowler with the most `balls` in
  `getPlayerMatchups().batting` (tie-break runs, then name); most-dismissed batter = opposing
  batter with the most `wickets` in `getPlayerMatchups().bowling` (tie-break balls, then
  name). Strong/weak opponent split compares `strike_rate` (batting, higher is better) or
  `economy` (bowling, lower is better) across opponent splits with a sample.
- **Delivery dominance bar:** shown on the Top head-to-head card from that row's
  `balls` and `dots`. Batting: scoring balls = `balls − dots` (teal) vs dot balls (pink).
  Bowling: dot balls bowled (teal) vs scoring balls conceded = `balls − dots` (pink).
  Percentages use the row's total `balls`.

### Cross-page displays

These derived displays read existing queries and add no columns to the warehouse.

- **Team identity colours:** `teamAccent(teamName)` in `web/lib/team-colors.ts` hashes the team
  name into one of five palette accents (cyan, lime, pink, rose, amber). These are generated
  identifiers for visual consistency only — they are not official kit or brand colours.
- **Leaderboard podium:** the top three rows of `getLeaderboard(metric, 10)` in default order,
  with the gap for ranks 2-3 shown as (leader value − row value) formatted for the metric
  (integers for Runs and Wickets, one decimal for Average and Strike rate).
- **Team standing bar:** segments show each team's `wins`, `losses`, `ties` and `no_results`
  as a share of `matches` from the team row returned by the teams query.
- **Tournament phase bento:** sorts the tournament's `matches_list` by `match_date` ascending
  then `match_id`; the final is the last match, and the champion is that match's `winner`
  (never recomputed). The final caption reuses `tournamentResultText`, so the existing Super
  Over policy and `(SO)` suffix still apply. Match count, `teams`, decided matches and
  scores of 180+ come from the tournament detail rows.
- **Match timeline:** every row of `matches_list` rendered as a card linking to
  `/scorecard?match=<match_id>`; winner highlight uses `winner === team`, result text uses
  `tournamentResultText`.
- **Metric deltas (Compare):** for the selected format, each metric row compares the shown
  players against the group best: highest value for Runs, Average, Strike rate and Wickets;
  lowest value for Economy. The gap is shown as `Best` when within rounding, otherwise the
  difference from the group best; Economy deltas use two decimals and Average / Strike rate
  deltas use one decimal.

## Core scoring rules

- **Legal ball:** not a wide and not a no-ball.
- **Batter ball faced:** all deliveries except wides; no-balls count.
- **Bowler runs:** batter runs + wides + no-balls; byes, leg-byes and penalties excluded.
- **Bowler wicket:** bowled, caught, lbw, stumped, hit wicket, caught and bowled.
- **Not a bowler wicket:** run-out, retired, obstruction, hit-the-ball-twice.
- **Team wicket:** all dismissals except retired hurt and retired not out.
- **Boundary:** batter runs 4/6, excluding `non_boundary` overthrows.
- **Super Over:** flagged in every fact; excluded from career views by default (`WHERE NOT super_over`); opt-in via the `*_with_super_over` views and the Player Profile toggle.
- **DLS:** `method` is preserved; no automatic adjustment is applied to totals.
