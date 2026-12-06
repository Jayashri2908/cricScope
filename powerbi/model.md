# Power BI Model and DAX Reference

The app's Tournament Report is built natively from the same DuckDB marts that feed
Power BI. This document describes the star schema and the DAX measures a rebuilt
report should use, so the `.pbix` / `.pbip` can be recreated without reverse
engineering the app.

## Star schema

Fact tables (many rows, foreign keys to dimensions):

| Table | Grain | Key columns |
|---|---|---|
| `fact_match` | one match | `match_id`, `date_key`, `team1_id`, `team2_id`, `winner_id`, `toss_winner_id`, `league_id`, `season_id` |
| `fact_innings` | one innings | `match_id`, `innings_number`, `batting_team_id`, `bowling_team_id`, `date_key`, `league_id`, `season_id` |
| `fact_delivery` | one ball | `delivery_id`, `match_id`, `batter_id`, `bowler_id`, `date_key`, `league_id`, `season_id` |
| `fact_batting_innings` | batter per innings | `match_id`, `innings_number`, `player_id` |
| `fact_bowling_innings` | bowler per innings | `match_id`, `innings_number`, `player_id` |
| `fact_wicket` | one dismissal | `match_id`, `innings_number`, `delivery_id` |
| `fact_player_match` | player per match | `match_id`, `player_id`, `team_id` |

Dimensions:

| Table | Columns |
|---|---|
| `dim_player` | `player_id`, `player_name`, `short_name`, `country` |
| `dim_team` | `team_id`, `team_name`, `team_type` |
| `dim_venue` | `venue_id`, `venue_name`, `city` |
| `dim_date` | `date_key`, `date`, `year`, `month`, `month_name`, `season` |
| `dim_league` | `league_id`, `league_name`, `league_type` |
| `dim_season` | `season_id`, `season_label`, `start_year`, `end_year` |
| `dim_phase` | `phase`, `phase_order` |

Relationships are single-direction, one-to-many from each dimension to its fact
column. Mark `dim_date` as the date table. Hide all foreign keys from report view.

The 28 exported Parquet files live in `powerbi/marts/`. A Power BI model can point
at them directly with the Parquet connector, or import CSV copies.

## Core measures

Create a dedicated `_Measures` table with display folders:
`01 Match`, `02 Scoring`, `03 Toss`, `04 Team`, `05 Venue`, `06 Player`.

```dax
Matches = COUNTROWS ( fact_match )

Completed =
CALCULATE ( [Matches], fact_match[outcome_type] <> "no result" )

Wins =
CALCULATE ( [Matches], NOT ISBLANK ( fact_match[winner_id] ) )

Losses = [Completed] - [Wins]

No Results = [Matches] - [Completed]

Win % = DIVIDE ( [Wins], [Completed] )
```

### Scoring

```dax
Innings =
CALCULATE ( COUNTROWS ( fact_innings ), fact_innings[super_over] = FALSE )

Runs = CALCULATE ( SUM ( fact_innings[runs] ), fact_innings[super_over] = FALSE )

Wickets = CALCULATE ( SUM ( fact_innings[wickets] ), fact_innings[super_over] = FALSE )

Avg 1st Innings =
AVERAGEX (
    FILTER ( fact_innings, fact_innings[innings_number] = 1 && fact_innings[super_over] = FALSE ),
    fact_innings[runs]
)

Avg 2nd Innings =
AVERAGEX (
    FILTER ( fact_innings, fact_innings[innings_number] = 2 && fact_innings[super_over] = FALSE ),
    fact_innings[runs]
)

Avg Aggregate = DIVIDE ( [Runs], [Innings] )

Highest Total =
MAXX ( FILTER ( fact_innings, fact_innings[super_over] = FALSE ), fact_innings[runs] )

Lowest Total =
MINX ( FILTER ( fact_innings, fact_innings[super_over] = FALSE ), fact_innings[runs] )

Scores 180+ =
COUNTROWS (
    FILTER ( fact_innings, fact_innings[super_over] = FALSE && fact_innings[runs] >= 180 )
)

Boundary % =
DIVIDE (
    CALCULATE ( SUM ( fact_delivery[is_boundary] ), fact_delivery[is_legal_ball] = TRUE ),
    CALCULATE ( COUNTROWS ( fact_delivery ), fact_delivery[is_legal_ball] = TRUE )
)

Dot Ball % =
DIVIDE (
    CALCULATE ( SUM ( fact_delivery[is_dot_ball] ), fact_delivery[is_legal_ball] = TRUE ),
    CALCULATE ( COUNTROWS ( fact_delivery ), fact_delivery[is_legal_ball] = TRUE )
)
```

### Toss and chase

```dax
Toss Winner Wins =
CALCULATE (
    [Wins],
    FILTER ( fact_match, fact_match[winner_id] = fact_match[toss_winner_id] )
)

Toss Win % = DIVIDE ( [Toss Winner Wins], [Matches] )

Chase Wins =
CALCULATE (
    [Wins],
    FILTER (
        fact_match,
        VAR SecondBat =
            CALCULATE (
                VALUES ( fact_innings[batting_team_id] ),
                fact_innings[innings_number] = 2,
                fact_innings[super_over] = FALSE
            )
        RETURN fact_match[winner_id] IN SecondBat
    )
)

Chase Win % = DIVIDE ( [Chase Wins], [Completed] )

Bat First Win % = 1 - [Chase Win %]
```

### Margins

```dax
Avg Runs Margin =
AVERAGEX ( FILTER ( fact_match, fact_match[win_by_runs] > 0 ), fact_match[win_by_runs] )

Avg Wickets Margin =
AVERAGEX ( FILTER ( fact_match, fact_match[win_by_wickets] > 0 ), fact_match[win_by_wickets] )

Close Matches =
COUNTROWS (
    FILTER (
        fact_match,
        ( fact_match[win_by_runs] > 0 && fact_match[win_by_runs] <= 10 )
            || ( fact_match[win_by_wickets] >= 7 )
    )
)
```

### Venue and team

```dax
Matches Hosted = COUNTROWS ( fact_match )

Venue Avg 1st Innings =
CALCULATE ( [Avg 1st Innings], ALLEXCEPT ( dim_venue, dim_venue[venue_id] ) )

Venue Chase Win % =
CALCULATE ( [Chase Win %], ALLEXCEPT ( dim_venue, dim_venue[venue_id] ) )

Team Runs Scored =
CALCULATE ( SUM ( fact_innings[runs] ), USERELATIONSHIP ( dim_team[team_id], fact_innings[batting_team_id] ) )

Team Runs Conceded =
CALCULATE ( SUM ( fact_innings[runs] ), USERELATIONSHIP ( dim_team[team_id], fact_innings[bowling_team_id] ) )

NRR Proxy = DIVIDE ( [Team Runs Scored] - [Team Runs Conceded], [Innings] )
```

### Player

```dax
POTM Awards =
CALCULATE (
    COUNTROWS ( fact_match ),
    USERELATIONSHIP ( dim_player[player_id], fact_match[player_of_match_id] )
)

Top Score = MAX ( fact_batting_innings[runs] )

Best Bowling =
MINX (
    FILTER ( fact_bowling_innings, fact_bowling_innings[wickets] > 0 ),
    fact_bowling_innings[economy]
)
```

## Report pages

1. **Tournament Overview** — match count, wins, win %, average first-innings score,
   chase win %, toss impact, highest total, phase run rates, top run scorers and
   wicket takers.
2. **Team Analysis** — standings table, win % bars, runs scored/conceded, recent
   results.
3. **Venue Analysis** — average first-innings score by venue, chase win %, matches
   hosted.
4. **Match Explorer** — date/team/venue slicers, scoreline, result, margin,
   player of the match, fall of wickets.

The Streamlit `Tournament Report` tab implements all four views for nine presets.
If a published Power BI report is available, set `PBI_EMBED_URL` and the tab will
render it instead of the native fallback.
