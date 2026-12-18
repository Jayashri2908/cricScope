# Power BI Model and DAX Reference

The Power BI companion is a versioned **PBIP** project:

- `powerbi/CricScope.pbip` — project entry point
- `powerbi/CricScope.Report/` — 4-page report on the `CricScopeDark` theme
- `powerbi/CricScope.SemanticModel/` — 10-table model and 36 DAX measures

This document describes the model as built. Edit the TMDL/PBIR files (or the
report in Power BI Desktop, saving as PBIP) and keep this file in sync.

## Data inputs and refresh

All 10 model tables are Power Query partitions that load a CSV file by name:

```powerquery
Csv.Document(File.Contents(MartFolder & "\<table>.csv"), [Delimiter=",", ...])
```

`MartFolder` is a model expression in
`CricScope.SemanticModel/definition/expressions.tmdl`. **It is currently an
absolute path on the build machine** (`...\powerbi\csv`), so refreshing on
another machine requires editing `MartFolder` (or the local CSV location).

- `pipeline.aggregate` writes **Parquet** marts to `powerbi/marts/` (29 files);
  add `--powerbi-csv` to also dump the 10 model tables to `powerbi/csv/` as
  CSV (`COPY ... (FORMAT CSV, HEADER)`).
- `powerbi/csv/` holds the 10 CSV copies the model reads; like `marts/`, it is
  gitignored and regenerated from the marts.

Replacing the absolute `MartFolder` with a relative/parameterised path remains
a Phase 6/9 follow-up.

> The web app's **Tournament Report** Power BI tab is built natively from
> DuckDB and is the fallback when no report is published to the web; the PBIP
> is for the companion Power BI experience.

## Star schema (as built)

Fact tables:

| Table | Grain | Key columns |
|---|---|---|
| `fact_match` | one match | `match_id`, `date_key`, `team1_id`, `team2_id`, `winner_id`, `toss_winner_id`, `league_id`, `season_id` |
| `fact_innings` | one innings | `match_id`, `innings_number`, `batting_team_id`, `bowling_team_id`, `date_key`, `league_id`, `season_id`, `super_over` |
| `fact_player_match` | player per match | `match_id`, `player_id`, `team_id`, `opponent_team_id` |
| `fact_team_match` | team per match (two rows per match) | `match_id`, `team_id`, `opponent_id`, `date_key`, `venue_id`, `league_id`, `season_id`, `result` |

Dimensions:

| Table | Columns |
|---|---|
| `dim_date` | `date_key`, `date`, `year`, `quarter`, `month`, `month_name`, `day`, `day_of_week`, `day_name`, `week` |
| `dim_player` | `player_id`, `name`, `unique_name`, `display_name`, `cricinfo_id`, `cricbuzz_id` |
| `dim_team` | `team_id`, `team_name`, `team_type`, `alias_count` |
| `dim_venue` | `venue_id`, `venue_name`, `city`, `matches` |
| `dim_league` | `league_id`, `league_name`, `league_type`, `source`, `matches` |
| `dim_season` | `season_id`, `season_label`, `start_year`, `end_year`, `matches` |

`fact_delivery`, `fact_wicket`, `fact_batting_innings`, `fact_bowling_innings`,
`dim_phase` and `dim_dismissal` are **not** in the Power BI model (they stay in
DuckDB; boundary/dot measures read `fact_innings` instead). Adding `fact_delivery`
is optional via `python -m pipeline.aggregate --include-deliveries`.

### Relationships

| From | To | Active |
|---|---|---|
| `fact_match.date_key` | `dim_date.date_key` | yes |
| `fact_match.venue_id` | `dim_venue.venue_id` | yes |
| `fact_match.league_id` | `dim_league.league_id` | yes |
| `fact_match.season_id` | `dim_season.season_id` | yes |
| `fact_match.team1_id` | `dim_team.team_id` | yes |
| `fact_match.team2_id` | `dim_team.team_id` | no |
| `fact_match.winner_id` | `dim_team.team_id` | no |
| `fact_match.toss_winner_id` | `dim_team.team_id` | no |
| `fact_innings.match_id` | `fact_match.match_id` | yes |
| `fact_player_match.match_id` | `fact_match.match_id` | yes |
| `fact_player_match.player_id` | `dim_player.player_id` | yes |
| `fact_team_match.venue_id` | `dim_venue.venue_id` | yes |
| `fact_team_match.date_key` | `dim_date.date_key` | yes |
| `fact_team_match.league_id` | `dim_league.league_id` | yes |
| `fact_team_match.season_id` | `dim_season.season_id` | yes |

## Measures (`_Measures.tmdl`, 36 measures)

**Match (6):** `Matches` (`COUNTROWS(fact_match)`), `Completed`
(`outcome_type <> "no_result"`), `Wins` (`outcome_type = "win"`),
`Losses`, `No Results`, `Win %`.

**Scoring (11):** `Total Runs` (`SUM(fact_innings[runs])`), `Total Wickets`,
`Innings` (`COUNTROWS(fact_innings)`), `Avg 1st Innings`, `Avg 2nd Innings`,
`Highest Total`, `Lowest Total` (`MINX` over innings with `legal_balls > 0`),
`180+ Scores`, `Boundaries`, `Boundary %` (`SUM(fours)`/`SUM(sixes)` weighted
via `fact_innings`), `Dot %` (`dot_balls / legal_balls`).

**Toss and chase (5):** `Toss Winner Wins` (`winner_id = toss_winner_id`),
`Toss Win %`, `Chase Wins`, `Chase %`, `Bat First Win %`.

**Team (8):** `Team Matches` (`COUNTROWS(fact_team_match)`), `Team Wins`
(`result = "W"`), `Team Win %` (`Team Wins / rows where result <> "NR"`),
`Runs For`, `Runs Against`, `Balls For`, `Balls Against`, `NRR Proxy`
(`Runs For/Balls For*6 - Runs Against/Balls Against*6`).

**Player (6):** `Player Runs`, `Player Wickets`, `POTM Awards`,
`Batting Average`, `Strike Rate`, `Economy`.

## Report pages (`CricScope.Report/`, 4 pages)

1. **Tournament Overview** (`overview`) — 12 visuals: title, KPI cards
   (matches, runs, average, chases, toss), league/season slicers, team table,
   trend chart, top batters table.
2. **Team Analysis** (`teams`) — 10 visuals: team/season slicers, title, KPI
   cards (Wins, Win %, Runs For, NRR Proxy), team table, opponents breakdown.
3. **Venue Analysis** (`venues`) — 9 visuals: venue/season slicers, title, KPI
   cards (avg, 180+ scores, chase %, matches), venue table, top venues.
4. **Match Explorer** (`matches`) — 8 visuals: league/season slicers, title,
   KPI cards (matches, completed, no results), match table.

The report uses the `CricScopeDark` theme
(`CricScope.Report/StaticResources/SharedResources/BaseThemes/CricScopeDark.json`).
Publishing to the Power BI Service and enabling **Publish to web** is still
pending; once published, set `NEXT_PUBLIC_PBI_EMBED_URL` and the Tournament
Report Power BI tab renders the report in an iframe.
