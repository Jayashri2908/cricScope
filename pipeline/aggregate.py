"""Build dimensions, aggregate facts, and the DuckDB serving database.

Run after ``python -m pipeline.parse``:

    python -m pipeline.aggregate
    python -m pipeline.aggregate --skip-marts

The script reads the Parquet facts in ``data/interim`` and writes
``data/processed/t20.duckdb`` plus Parquet marts under ``powerbi/marts``.
"""

from __future__ import annotations

import argparse
import time
from pathlib import Path

import duckdb

from pipeline.config import INTERIM_DIR, PROCESSED_DIR, REPO_ROOT, ensure_dirs

DB_PATH = PROCESSED_DIR / "t20.duckdb"
MARTS_DIR = REPO_ROOT / "powerbi" / "marts"
POWERBI_CSV_DIR = REPO_ROOT / "powerbi" / "csv"

POWERBI_TABLES = (
    "dim_date",
    "dim_league",
    "dim_player",
    "dim_season",
    "dim_team",
    "dim_venue",
    "fact_innings",
    "fact_match",
    "fact_player_match",
    "fact_team_match",
)

FACT_FILES = (
    "fact_match",
    "fact_innings",
    "fact_delivery",
    "fact_wicket",
    "dim_player",
)


def log(message: str) -> None:
    print(f"[aggregate] {message}", flush=True)


def _pq(table: str) -> str:
    return (INTERIM_DIR / f"{table}.parquet").as_posix()


def _table_exists(con: duckdb.DuckDBPyConnection, name: str) -> bool:
    return bool(
        con.execute(
            "SELECT count(*) FROM information_schema.tables WHERE table_name = ?",
            [name],
        ).fetchone()[0]
    )


def register_raw_views(con: duckdb.DuckDBPyConnection) -> None:
    for table in FACT_FILES:
        path = Path(_pq(table))
        if not path.exists():
            raise FileNotFoundError(f"Missing {path}. Run: python -m pipeline.parse")
        con.execute(f"CREATE OR REPLACE VIEW raw_{table} AS SELECT * FROM read_parquet('{_pq(table)}')")
    log("registered interim Parquet views")


def build_dimensions(con: duckdb.DuckDBPyConnection) -> None:
    con.execute(
        """
        CREATE OR REPLACE TABLE team_aliases AS
        WITH names AS (
            SELECT team1 AS team_name, team_type FROM raw_fact_match
            UNION ALL
            SELECT team2 AS team_name, team_type FROM raw_fact_match
        ),
        canonical AS (
            SELECT DISTINCT
                team_name,
                team_type,
                CASE team_name
                    WHEN 'Royal Challengers Bangalore' THEN 'Royal Challengers Bengaluru'
                    WHEN 'Kings XI Punjab' THEN 'Punjab Kings'
                    WHEN 'Delhi Daredevils' THEN 'Delhi Capitals'
                    WHEN 'Rising Pune Supergiants' THEN 'Rising Pune Supergiant'
                    ELSE team_name
                END AS canonical_name
            FROM names
        )
        SELECT
            team_name,
            team_type,
            canonical_name,
            lower(trim(regexp_replace(canonical_name, '[^A-Za-z0-9]+', '-', 'g'), '-')) AS team_id
        FROM canonical
        """
    )

    con.execute(
        """
        CREATE OR REPLACE TABLE dim_team AS
        SELECT
            ta.team_id,
            any_value(ta.canonical_name) AS team_name,
            CASE
                WHEN any_value(ta.team_type) = 'international' THEN 'International'
                ELSE 'Franchise'
            END AS team_type,
            count(DISTINCT ta.team_name) AS alias_count
        FROM team_aliases AS ta
        GROUP BY ta.team_id
        ORDER BY team_name
        """
    )

    con.execute(
        """
        CREATE OR REPLACE TABLE dim_league AS
        SELECT
            source AS league_id,
            CASE source
                WHEN 'ipl' THEN 'Indian Premier League'
                WHEN 'bbl' THEN 'Big Bash League'
                WHEN 'cpl' THEN 'Caribbean Premier League'
                WHEN 'sa20' THEN 'SA20'
                WHEN 'ilt20' THEN 'International League T20'
                WHEN 't20i_male' THEN 'Men''s T20 Internationals'
                ELSE source
            END AS league_name,
            CASE
                WHEN source = 't20i_male' THEN 'International'
                ELSE 'Franchise'
            END AS league_type,
            source,
            count(*) AS matches
        FROM raw_fact_match
        GROUP BY source
        ORDER BY league_name
        """
    )

    con.execute(
        """
        CREATE OR REPLACE TABLE dim_season AS
        SELECT
            replace(season, '/', '-') AS season_id,
            season AS season_label,
            coalesce(try_cast(split_part(season, '/', 1) AS INTEGER), 0) AS start_year,
            CASE
                WHEN contains(season, '/') THEN
                    2000 + coalesce(try_cast(split_part(season, '/', 2) AS INTEGER), 0)
                ELSE coalesce(try_cast(season AS INTEGER), 0)
            END AS end_year,
            count(*) AS matches
        FROM raw_fact_match
        GROUP BY season
        ORDER BY start_year, season
        """
    )

    con.execute(
        """
        CREATE OR REPLACE TABLE dim_venue AS
        SELECT
            venue_id,
            any_value(venue) AS venue_name,
            any_value(city) AS city,
            count(*) AS matches
        FROM raw_fact_match
        GROUP BY venue_id
        ORDER BY venue_name
        """
    )

    con.execute(
        """
        CREATE OR REPLACE TABLE dim_date AS
        WITH bounds AS (
            SELECT min(match_date) AS min_date, max(match_date) AS max_date FROM raw_fact_match
        ),
        days AS (
            SELECT cast(day AS DATE) AS date
            FROM bounds, generate_series(min_date, max_date, INTERVAL 1 DAY) AS t(day)
        )
        SELECT
            cast(strftime(date, '%Y%m%d') AS INTEGER) AS date_key,
            date,
            year(date) AS year,
            quarter(date) AS quarter,
            month(date) AS month,
            monthname(date) AS month_name,
            day(date) AS day,
            dayofweek(date) AS day_of_week,
            dayname(date) AS day_name,
            week(date) AS week
        FROM days
        ORDER BY date
        """
    )

    con.execute(
        """
        CREATE OR REPLACE TABLE dim_phase AS
        SELECT * FROM (VALUES
            ('Powerplay', 1, 6, 'First six overs'),
            ('Middle', 7, 15, 'Overs seven to fifteen'),
            ('Death', 16, 20, 'Final five overs'),
            ('Super Over', NULL, NULL, 'One-over eliminator')
        ) AS t(phase_id, over_start, over_end, description)
        """
    )

    con.execute(
        """
        CREATE OR REPLACE TABLE dim_dismissal AS
        SELECT
            lower(trim(regexp_replace(wicket_kind, '[^A-Za-z0-9]+', '-', 'g'), '-')) AS dismissal_id,
            any_value(wicket_kind) AS dismissal_kind,
            any_value(is_bowler_wicket) AS is_bowler_wicket,
            any_value(team_wicket) AS counts_as_team_wicket,
            any_value(wicket_kind) IN ('caught', 'caught and bowled', 'stumped', 'run out') AS credits_fielder
        FROM raw_fact_wicket
        GROUP BY wicket_kind
        ORDER BY dismissal_kind
        """
    )

    con.execute(
        """
        CREATE OR REPLACE TABLE dim_player AS
        SELECT
            player_id,
            name,
            unique_name,
            coalesce(nullif(unique_name, ''), name) AS display_name,
            cricinfo_id,
            cricbuzz_id
        FROM raw_dim_player
        """
    )
    log("built dimensions")


def build_match_and_innings(con: duckdb.DuckDBPyConnection) -> None:
    con.execute(
        """
        CREATE OR REPLACE TABLE fact_match AS
        SELECT
            m.*,
            CASE m.source
                WHEN 'ipl' THEN 'ipl'
                WHEN 't20i_male' THEN 't20i_male'
                ELSE m.source
            END AS league_id,
            replace(m.season, '/', '-') AS season_id,
            cast(strftime(m.match_date, '%Y%m%d') AS INTEGER) AS date_key,
            t1.team_id AS team1_id,
            t2.team_id AS team2_id,
            tw.team_id AS winner_id,
            tt.team_id AS toss_winner_id
        FROM raw_fact_match m
        LEFT JOIN team_aliases t1 ON t1.team_name = m.team1
        LEFT JOIN team_aliases t2 ON t2.team_name = m.team2
        LEFT JOIN team_aliases tw ON tw.team_name = m.winner
        LEFT JOIN team_aliases tt ON tt.team_name = m.toss_winner
        """
    )

    con.execute(
        """
        CREATE OR REPLACE TABLE fact_innings AS
        SELECT
            i.*,
            m.league_id,
            m.season_id,
            m.match_date,
            m.date_key,
            bt.team_id AS batting_team_id,
            bw.team_id AS bowling_team_id
        FROM raw_fact_innings i
        JOIN fact_match m USING (match_id)
        LEFT JOIN team_aliases bt ON bt.team_name = i.batting_team
        LEFT JOIN team_aliases bw ON bw.team_name = i.bowling_team
        """
    )

    con.execute(
        """
        CREATE OR REPLACE TABLE fact_delivery AS
        SELECT
            d.*,
            m.league_id,
            m.season_id,
            m.match_date,
            m.date_key
        FROM raw_fact_delivery d
        JOIN fact_match m USING (match_id)
        """
    )

    con.execute(
        """
        CREATE OR REPLACE TABLE fact_wicket AS
        SELECT
            w.*,
            i.batting_team,
            i.bowling_team,
            i.batting_team_id,
            i.bowling_team_id,
            i.league_id,
            i.season_id,
            i.match_date,
            i.date_key
        FROM raw_fact_wicket w
        JOIN fact_innings i USING (match_id, innings_number)
        """
    )
    log("built match, innings, delivery, and wicket tables")


def build_batting_fact(con: duckdb.DuckDBPyConnection) -> None:
    con.execute(
        """
        CREATE OR REPLACE TABLE fact_batting_innings AS
        WITH bat AS (
            SELECT
                match_id,
                innings_number,
                batter_id AS player_id,
                any_value(batter_name) AS player_name,
                any_value(batting_team) AS team,
                any_value(bowling_team) AS opponent,
                any_value(league_id) AS league_id,
                any_value(season_id) AS season_id,
                any_value(match_date) AS match_date,
                any_value(date_key) AS date_key,
                any_value(super_over) AS super_over,
                sum(runs_batter) AS runs,
                sum(cast(is_ball_faced AS INTEGER)) AS balls_faced,
                sum(cast(is_four AS INTEGER)) AS fours,
                sum(cast(is_six AS INTEGER)) AS sixes,
                sum(cast(is_dot_ball AND is_ball_faced AS INTEGER)) AS dot_balls,
                min(over_number * 100 + ball_in_over) AS first_ball_order
            FROM fact_delivery
            GROUP BY match_id, innings_number, batter_id
        ),
        outs AS (
            SELECT
                match_id,
                innings_number,
                player_out_id AS player_id,
                any_value(player_out_name) AS player_name,
                any_value(batting_team) AS batting_team,
                any_value(bowling_team) AS bowling_team,
                any_value(league_id) AS league_id,
                any_value(season_id) AS season_id,
                any_value(match_date) AS match_date,
                any_value(date_key) AS date_key,
                any_value(super_over) AS super_over,
                any_value(wicket_kind) FILTER (WHERE team_wicket) AS dismissal_kind,
                any_value(bowler_id) FILTER (WHERE team_wicket) AS bowler_id,
                any_value(bowler_name) FILTER (WHERE team_wicket) AS bowler_name,
                any_value(fielder_1_id) FILTER (WHERE team_wicket) AS fielder_id,
                any_value(fielder_1_name) FILTER (WHERE team_wicket) AS fielder_name,
                bool_or(team_wicket) AS is_out,
                bool_or(wicket_kind = 'retired hurt') AS retired_hurt,
                bool_or(wicket_kind = 'retired not out') AS retired_not_out
            FROM fact_wicket
            GROUP BY match_id, innings_number, player_out_id
        ),
        combined AS (
            SELECT
                coalesce(b.match_id, o.match_id) AS match_id,
                coalesce(b.innings_number, o.innings_number) AS innings_number,
                coalesce(b.player_id, o.player_id) AS player_id,
                coalesce(b.player_name, o.player_name) AS player_name,
                coalesce(b.team, o.batting_team) AS team,
                coalesce(b.opponent, o.bowling_team) AS opponent,
                coalesce(b.league_id, o.league_id) AS league_id,
                coalesce(b.season_id, o.season_id) AS season_id,
                coalesce(b.match_date, o.match_date) AS match_date,
                coalesce(b.date_key, o.date_key) AS date_key,
                coalesce(b.super_over, o.super_over, false) AS super_over,
                coalesce(b.runs, 0) AS runs,
                coalesce(b.balls_faced, 0) AS balls_faced,
                coalesce(b.fours, 0) AS fours,
                coalesce(b.sixes, 0) AS sixes,
                coalesce(b.dot_balls, 0) AS dot_balls,
                b.first_ball_order,
                coalesce(o.is_out, false) AS is_out,
                coalesce(o.retired_hurt, false) AS retired_hurt,
                coalesce(o.retired_not_out, false) AS retired_not_out,
                coalesce(
                    o.dismissal_kind,
                    CASE
                        WHEN o.retired_hurt THEN 'retired hurt'
                        WHEN o.retired_not_out THEN 'retired not out'
                        ELSE 'not out'
                    END
                ) AS dismissal_kind,
                o.bowler_id,
                o.bowler_name,
                o.fielder_id,
                o.fielder_name
            FROM bat b
            FULL OUTER JOIN outs o
                ON b.match_id = o.match_id
                AND b.innings_number = o.innings_number
                AND b.player_id = o.player_id
        )
        SELECT
            match_id || '-' || innings_number AS inning_id,
            match_id,
            innings_number,
            player_id,
            player_name,
            team,
            opponent,
            league_id,
            season_id,
            match_date,
            date_key,
            super_over,
            row_number() OVER (
                PARTITION BY match_id, innings_number
                ORDER BY first_ball_order NULLS LAST, player_name
            ) AS batting_position,
            runs,
            balls_faced,
            fours,
            sixes,
            dot_balls,
            is_out,
            not is_out AS not_out,
            retired_hurt,
            retired_not_out,
            dismissal_kind,
            bowler_id,
            bowler_name,
            fielder_id,
            fielder_name,
            CASE
                WHEN balls_faced > 0 THEN runs * 100.0 / balls_faced
                ELSE NULL
            END AS strike_rate
        FROM combined
        """
    )
    log("built fact_batting_innings")


def build_bowling_fact(con: duckdb.DuckDBPyConnection) -> None:
    con.execute(
        """
        CREATE OR REPLACE TABLE fact_bowling_innings AS
        WITH bowl AS (
            SELECT
                match_id,
                innings_number,
                bowler_id AS player_id,
                any_value(bowler_name) AS bowler_name,
                any_value(bowling_team) AS team,
                any_value(batting_team) AS opponent,
                any_value(league_id) AS league_id,
                any_value(season_id) AS season_id,
                any_value(match_date) AS match_date,
                any_value(date_key) AS date_key,
                any_value(super_over) AS super_over,
                sum(bowler_runs) AS runs_conceded,
                sum(cast(is_legal_ball AS INTEGER)) AS legal_balls,
                sum(extras_wides) AS wides,
                sum(extras_noballs) AS noballs,
                sum(cast(is_dot_ball AS INTEGER)) AS dot_balls,
                sum(cast(is_four AS INTEGER)) AS fours,
                sum(cast(is_six AS INTEGER)) AS sixes
            FROM fact_delivery
            GROUP BY match_id, innings_number, bowler_id
        ),
        over_stats AS (
            SELECT
                match_id,
                innings_number,
                bowler_id,
                over_number,
                sum(bowler_runs) AS runs,
                sum(cast(is_legal_ball AS INTEGER)) AS legal_balls
            FROM fact_delivery
            WHERE NOT super_over
            GROUP BY match_id, innings_number, bowler_id, over_number
        ),
        maidens AS (
            SELECT
                match_id,
                innings_number,
                bowler_id,
                count(*) FILTER (WHERE legal_balls = 6 AND runs = 0) AS maidens
            FROM over_stats
            GROUP BY match_id, innings_number, bowler_id
        ),
        wickets AS (
            SELECT
                match_id,
                innings_number,
                bowler_id,
                count(*) FILTER (WHERE is_bowler_wicket) AS wickets
            FROM fact_wicket
            GROUP BY match_id, innings_number, bowler_id
        )
        SELECT
            b.match_id,
            b.innings_number,
            b.player_id,
            b.bowler_name,
            b.team,
            b.opponent,
            b.league_id,
            b.season_id,
            b.match_date,
            b.date_key,
            b.super_over,
            b.runs_conceded,
            b.legal_balls,
            cast(floor(b.legal_balls / 6) AS INTEGER) || '.' || cast(b.legal_balls % 6 AS VARCHAR) AS overs,
            b.wides,
            b.noballs,
            b.dot_balls,
            b.fours,
            b.sixes,
            coalesce(m.maidens, 0) AS maidens,
            coalesce(w.wickets, 0) AS wickets,
            CASE
                WHEN b.legal_balls > 0 THEN b.runs_conceded * 6.0 / b.legal_balls
                ELSE NULL
            END AS economy,
            CASE
                WHEN coalesce(w.wickets, 0) > 0 THEN b.runs_conceded * 1.0 / w.wickets
                ELSE NULL
            END AS bowling_average,
            CASE
                WHEN coalesce(w.wickets, 0) > 0 THEN b.legal_balls * 1.0 / w.wickets
                ELSE NULL
            END AS bowling_strike_rate
        FROM bowl b
        LEFT JOIN maidens m
            ON b.match_id = m.match_id
            AND b.innings_number = m.innings_number
            AND b.player_id = m.bowler_id
        LEFT JOIN wickets w
            ON b.match_id = w.match_id
            AND b.innings_number = w.innings_number
            AND b.player_id = w.bowler_id
        """
    )
    log("built fact_bowling_innings")


def build_fielding_fact(con: duckdb.DuckDBPyConnection) -> None:
    con.execute(
        """
        CREATE OR REPLACE TABLE fact_fielding_innings AS
        WITH primary_fielder AS (
            SELECT
                match_id,
                innings_number,
                fielder_1_id AS player_id,
                any_value(fielder_1_name) AS player_name,
                any_value(bowling_team) AS team,
                any_value(batting_team) AS opponent,
                any_value(bowling_team_id) AS team_id,
                any_value(batting_team_id) AS opponent_team_id,
                any_value(league_id) AS league_id,
                any_value(season_id) AS season_id,
                any_value(match_date) AS match_date,
                any_value(date_key) AS date_key,
                any_value(super_over) AS super_over,
                count(*) FILTER (WHERE wicket_kind IN ('caught', 'caught and bowled')) AS catches,
                count(*) FILTER (WHERE wicket_kind = 'stumped') AS stumpings,
                count(*) FILTER (WHERE wicket_kind = 'run out') AS run_outs
            FROM fact_wicket
            WHERE fielder_1_id IS NOT NULL
            GROUP BY match_id, innings_number, fielder_1_id
        ),
        assist_rows AS (
            SELECT
                match_id,
                innings_number,
                fielder_2_id AS player_id,
                fielder_2_name AS player_name,
                bowling_team,
                batting_team,
                bowling_team_id,
                batting_team_id,
                league_id,
                season_id,
                match_date,
                date_key,
                super_over
            FROM fact_wicket
            WHERE wicket_kind = 'run out' AND fielder_2_id IS NOT NULL
            UNION ALL
            SELECT
                match_id,
                innings_number,
                fielder_3_id AS player_id,
                fielder_3_name AS player_name,
                bowling_team,
                batting_team,
                bowling_team_id,
                batting_team_id,
                league_id,
                season_id,
                match_date,
                date_key,
                super_over
            FROM fact_wicket
            WHERE wicket_kind = 'run out' AND fielder_3_id IS NOT NULL
        ),
        assists AS (
            SELECT
                match_id,
                innings_number,
                player_id,
                any_value(player_name) AS player_name,
                any_value(bowling_team) AS team,
                any_value(batting_team) AS opponent,
                any_value(bowling_team_id) AS team_id,
                any_value(batting_team_id) AS opponent_team_id,
                any_value(league_id) AS league_id,
                any_value(season_id) AS season_id,
                any_value(match_date) AS match_date,
                any_value(date_key) AS date_key,
                any_value(super_over) AS super_over,
                count(*) AS run_out_assists
            FROM assist_rows
            GROUP BY match_id, innings_number, player_id
        )
        SELECT
            coalesce(p.match_id, a.match_id) AS match_id,
            coalesce(p.innings_number, a.innings_number) AS innings_number,
            coalesce(p.player_id, a.player_id) AS player_id,
            coalesce(p.player_name, a.player_name) AS player_name,
            coalesce(p.team, a.team) AS team,
            coalesce(p.opponent, a.opponent) AS opponent,
            coalesce(p.team_id, a.team_id) AS team_id,
            coalesce(p.opponent_team_id, a.opponent_team_id) AS opponent_team_id,
            coalesce(p.league_id, a.league_id) AS league_id,
            coalesce(p.season_id, a.season_id) AS season_id,
            coalesce(p.match_date, a.match_date) AS match_date,
            coalesce(p.date_key, a.date_key) AS date_key,
            coalesce(p.super_over, a.super_over, false) AS super_over,
            coalesce(p.catches, 0) AS catches,
            coalesce(p.stumpings, 0) AS stumpings,
            coalesce(p.run_outs, 0) AS run_outs,
            coalesce(a.run_out_assists, 0) AS run_out_assists,
            coalesce(p.catches, 0) + coalesce(p.stumpings, 0) + coalesce(p.run_outs, 0) AS total_dismissals
        FROM primary_fielder p
        FULL OUTER JOIN assists a
            ON p.match_id = a.match_id
            AND p.innings_number = a.innings_number
            AND p.player_id = a.player_id
        """
    )
    log("built fact_fielding_innings")


def build_player_match_fact(con: duckdb.DuckDBPyConnection) -> None:
    con.execute(
        """
        CREATE OR REPLACE TABLE fact_player_match AS
        WITH batting AS (
            SELECT
                match_id,
                player_id,
                any_value(player_name) AS player_name,
                any_value(team) AS team,
                any_value(opponent) AS opponent,
                count(*) AS batting_innings,
                sum(runs) AS runs,
                sum(balls_faced) AS balls_faced,
                sum(fours) AS fours,
                sum(sixes) AS sixes,
                bool_or(is_out) AS is_out,
                bool_or(super_over) AS super_over
            FROM fact_batting_innings
            GROUP BY match_id, player_id
        ),
        bowling AS (
            SELECT
                match_id,
                player_id,
                any_value(bowler_name) AS player_name,
                any_value(team) AS team,
                any_value(opponent) AS opponent,
                count(*) AS bowling_innings,
                sum(wickets) AS wickets,
                sum(runs_conceded) AS runs_conceded,
                sum(legal_balls) AS legal_balls,
                sum(maidens) AS maidens,
                bool_or(super_over) AS super_over
            FROM fact_bowling_innings
            GROUP BY match_id, player_id
        ),
        fielding AS (
            SELECT
                match_id,
                player_id,
                any_value(player_name) AS player_name,
                any_value(team) AS team,
                any_value(opponent) AS opponent,
                count(*) AS fielding_innings,
                sum(catches) AS catches,
                sum(stumpings) AS stumpings,
                sum(run_outs) AS run_outs,
                sum(run_out_assists) AS run_out_assists,
                bool_or(super_over) AS super_over
            FROM fact_fielding_innings
            GROUP BY match_id, player_id
        ),
        keys AS (
            SELECT match_id, player_id FROM batting
            UNION
            SELECT match_id, player_id FROM bowling
            UNION
            SELECT match_id, player_id FROM fielding
        ),
        combined AS (
            SELECT
                k.match_id,
                k.player_id,
                coalesce(dp.display_name, b.player_name, bo.player_name, f.player_name) AS player_name,
                coalesce(b.team, bo.team, f.team) AS team,
                coalesce(b.opponent, bo.opponent, f.opponent) AS opponent,
                coalesce(b.batting_innings, 0) AS batting_innings,
                coalesce(b.runs, 0) AS runs,
                coalesce(b.balls_faced, 0) AS balls_faced,
                coalesce(b.fours, 0) AS fours,
                coalesce(b.sixes, 0) AS sixes,
                coalesce(b.is_out, false) AS is_out,
                coalesce(bo.bowling_innings, 0) AS bowling_innings,
                coalesce(bo.wickets, 0) AS wickets,
                coalesce(bo.runs_conceded, 0) AS runs_conceded,
                coalesce(bo.legal_balls, 0) AS legal_balls,
                coalesce(bo.maidens, 0) AS maidens,
                coalesce(f.fielding_innings, 0) AS fielding_innings,
                coalesce(f.catches, 0) AS catches,
                coalesce(f.stumpings, 0) AS stumpings,
                coalesce(f.run_outs, 0) AS run_outs,
                coalesce(f.run_out_assists, 0) AS run_out_assists,
                coalesce(b.super_over, bo.super_over, f.super_over, false) AS super_over
            FROM keys k
            LEFT JOIN batting b ON k.match_id = b.match_id AND k.player_id = b.player_id
            LEFT JOIN bowling bo ON k.match_id = bo.match_id AND k.player_id = bo.player_id
            LEFT JOIN fielding f ON k.match_id = f.match_id AND k.player_id = f.player_id
            LEFT JOIN dim_player dp ON dp.player_id = k.player_id
        )
        SELECT
            c.match_id,
            c.player_id,
            c.player_name,
            c.team,
            c.opponent,
            m.source,
            m.league_id,
            m.season_id,
            m.match_date,
            m.date_key,
            m.competition,
            m.stage,
            m.venue,
            m.city,
            m.venue_id,
            c.super_over,
            c.batting_innings,
            c.runs,
            c.balls_faced,
            c.fours,
            c.sixes,
            c.is_out,
            c.bowling_innings,
            c.wickets,
            c.runs_conceded,
            c.legal_balls,
            c.maidens,
            c.fielding_innings,
            c.catches,
            c.stumpings,
            c.run_outs,
            c.run_out_assists,
            c.catches + c.stumpings + c.run_outs AS fielding_dismissals,
            CASE
                WHEN c.team = m.team1 THEN m.team1_id
                WHEN c.team = m.team2 THEN m.team2_id
                ELSE NULL
            END AS team_id,
            CASE
                WHEN c.team = m.team1 THEN m.team2_id
                WHEN c.team = m.team2 THEN m.team1_id
                ELSE NULL
            END AS opponent_team_id,
            coalesce(m.winner_id = (
                CASE
                    WHEN c.team = m.team1 THEN m.team1_id
                    WHEN c.team = m.team2 THEN m.team2_id
                    ELSE NULL
                END
            ), false) AS won_match,
            coalesce(m.player_of_match_id = c.player_id, false) AS is_player_of_match
        FROM combined c
        JOIN fact_match m USING (match_id)
        """
    )
    log("built fact_player_match")


def build_team_match_fact(con: duckdb.DuckDBPyConnection) -> None:
    con.execute(
        """
        CREATE OR REPLACE TABLE fact_team_match AS
        WITH batting AS (
            SELECT
                match_id,
                batting_team AS team,
                batting_team_id AS team_id,
                sum(runs) AS runs_for,
                sum(wickets) AS wickets_for,
                sum(legal_balls) AS balls_for
            FROM fact_innings
            WHERE NOT super_over
            GROUP BY match_id, batting_team, batting_team_id
        ),
        sides AS (
            SELECT
                match_id,
                team1 AS team,
                team1_id AS team_id,
                team2 AS opponent,
                team2_id AS opponent_id
            FROM fact_match
            UNION ALL
            SELECT
                match_id,
                team2,
                team2_id,
                team1,
                team1_id
            FROM fact_match
        ),
        joined AS (
            SELECT
                s.match_id,
                s.team,
                s.team_id,
                s.opponent,
                s.opponent_id,
                b.runs_for,
                b.wickets_for,
                b.balls_for,
                o.runs_for AS runs_against,
                o.wickets_for AS wickets_against,
                o.balls_for AS balls_against
            FROM sides s
            LEFT JOIN batting b
                ON b.match_id = s.match_id
                AND b.team_id = s.team_id
            LEFT JOIN batting o
                ON o.match_id = s.match_id
                AND o.team_id = s.opponent_id
        )
        SELECT
            j.match_id,
            m.match_date,
            m.date_key,
            m.league_id,
            m.season_id,
            m.venue_id,
            m.venue,
            m.city,
            m.team1,
            m.team2,
            m.toss_winner,
            m.toss_decision,
            m.winner,
            m.outcome_type,
            m.decided_by,
            m.super_over,
            j.team,
            j.team_id,
            j.opponent,
            j.opponent_id,
            CASE
                WHEN m.outcome_type = 'no_result' THEN 'NR'
                WHEN m.outcome_type = 'tie' THEN 'T'
                WHEN m.winner_id IS NULL THEN 'NR'
                WHEN m.winner_id = j.team_id THEN 'W'
                ELSE 'L'
            END AS result,
            coalesce(m.winner_id = j.team_id, false) AS won,
            coalesce(m.toss_winner_id = j.team_id, false) AS toss_won,
            j.runs_for,
            j.wickets_for,
            j.balls_for,
            j.runs_against,
            j.wickets_against,
            j.balls_against
        FROM joined j
        JOIN fact_match m USING (match_id)
        """
    )
    log("built fact_team_match")


def build_phase_facts(con: duckdb.DuckDBPyConnection) -> None:
    con.execute(
        """
        CREATE OR REPLACE TABLE fact_phase_batting AS
        SELECT
            match_id,
            innings_number,
            batter_id AS player_id,
            any_value(batter_name) AS player_name,
            any_value(batting_team) AS team,
            any_value(bowling_team) AS opponent,
            phase,
            any_value(league_id) AS league_id,
            any_value(season_id) AS season_id,
            any_value(match_date) AS match_date,
            any_value(date_key) AS date_key,
            any_value(super_over) AS super_over,
            sum(runs_batter) AS runs,
            sum(cast(is_ball_faced AS INTEGER)) AS balls_faced,
            sum(cast(is_four AS INTEGER)) AS fours,
            sum(cast(is_six AS INTEGER)) AS sixes,
            sum(cast(is_dot_ball AND is_ball_faced AS INTEGER)) AS dot_balls,
            CASE
                WHEN sum(cast(is_ball_faced AS INTEGER)) > 0
                THEN sum(runs_batter) * 100.0 / sum(cast(is_ball_faced AS INTEGER))
                ELSE NULL
            END AS strike_rate
        FROM fact_delivery
        GROUP BY match_id, innings_number, batter_id, phase
        """
    )

    con.execute(
        """
        CREATE OR REPLACE TABLE fact_phase_bowling AS
        WITH bowl AS (
            SELECT
                match_id,
                innings_number,
                bowler_id AS player_id,
                any_value(bowler_name) AS player_name,
                any_value(bowling_team) AS team,
                any_value(batting_team) AS opponent,
                phase,
                any_value(league_id) AS league_id,
                any_value(season_id) AS season_id,
                any_value(match_date) AS match_date,
                any_value(date_key) AS date_key,
                any_value(super_over) AS super_over,
                sum(bowler_runs) AS runs_conceded,
                sum(cast(is_legal_ball AS INTEGER)) AS legal_balls,
                sum(extras_wides) AS wides,
                sum(extras_noballs) AS noballs,
                sum(cast(is_dot_ball AS INTEGER)) AS dot_balls
            FROM fact_delivery
            GROUP BY match_id, innings_number, bowler_id, phase
        ),
        wickets AS (
            SELECT
                d.match_id,
                d.innings_number,
                d.bowler_id,
                d.phase,
                count(*) FILTER (WHERE w.is_bowler_wicket) AS wickets
            FROM fact_wicket w
            JOIN fact_delivery d USING (delivery_id)
            GROUP BY d.match_id, d.innings_number, d.bowler_id, d.phase
        )
        SELECT
            b.match_id,
            b.innings_number,
            b.player_id,
            b.player_name,
            b.team,
            b.opponent,
            b.phase,
            b.league_id,
            b.season_id,
            b.match_date,
            b.date_key,
            b.super_over,
            b.runs_conceded,
            b.legal_balls,
            cast(floor(b.legal_balls / 6) AS INTEGER) || '.' || cast(b.legal_balls % 6 AS VARCHAR) AS overs,
            b.wides,
            b.noballs,
            b.dot_balls,
            coalesce(w.wickets, 0) AS wickets,
            CASE
                WHEN b.legal_balls > 0 THEN b.runs_conceded * 6.0 / b.legal_balls
                ELSE NULL
            END AS economy
        FROM bowl b
        LEFT JOIN wickets w
            ON b.match_id = w.match_id
            AND b.innings_number = w.innings_number
            AND b.player_id = w.bowler_id
            AND b.phase = w.phase
        """
    )
    log("built phase facts")


def _career_view_sql(view_name: str, include_super_over: bool) -> str:
    where_so = "" if include_super_over else "WHERE NOT super_over"
    and_so = "" if include_super_over else "AND NOT super_over"
    return f"""
        CREATE OR REPLACE VIEW {view_name} AS
        WITH matches AS (
            SELECT
                player_id,
                any_value(player_name) AS player_name,
                count(*) AS matches,
                sum(cast(is_player_of_match AS INTEGER)) AS player_of_match_awards,
                sum(cast(won_match AS INTEGER)) AS wins
            FROM fact_player_match
            GROUP BY player_id
        ),
        batting AS (
            SELECT
                player_id,
                count(*) AS batting_innings,
                sum(runs) AS runs,
                sum(balls_faced) AS balls_faced,
                sum(cast(is_out AS INTEGER)) AS dismissals,
                count(*) FILTER (WHERE runs >= 50 AND runs < 100) AS fifties,
                count(*) FILTER (WHERE runs >= 100) AS hundreds,
                max(runs) AS high_score,
                sum(fours) AS fours,
                sum(sixes) AS sixes
            FROM fact_batting_innings
            {where_so}
            GROUP BY player_id
        ),
        bowling AS (
            SELECT
                player_id,
                count(*) AS bowling_innings,
                sum(wickets) AS wickets,
                sum(runs_conceded) AS runs_conceded,
                sum(legal_balls) AS legal_balls,
                sum(maidens) AS maidens
            FROM fact_bowling_innings
            {where_so}
            GROUP BY player_id
        ),
        fielding AS (
            SELECT
                player_id,
                sum(catches) AS catches,
                sum(stumpings) AS stumpings,
                sum(run_outs) AS run_outs,
                sum(run_out_assists) AS run_out_assists
            FROM fact_fielding_innings
            {where_so}
            GROUP BY player_id
        ),
        base AS (
            SELECT
                m.player_id,
                m.player_name,
                m.matches,
                coalesce(b.batting_innings, 0) AS batting_innings,
                coalesce(b.runs, 0) AS runs,
                coalesce(b.balls_faced, 0) AS balls_faced,
                coalesce(b.dismissals, 0) AS dismissals,
                coalesce(b.fifties, 0) AS fifties,
                coalesce(b.hundreds, 0) AS hundreds,
                coalesce(b.high_score, 0) AS high_score,
                coalesce(b.fours, 0) AS fours,
                coalesce(b.sixes, 0) AS sixes,
                coalesce(bo.bowling_innings, 0) AS bowling_innings,
                coalesce(bo.wickets, 0) AS wickets,
                coalesce(bo.runs_conceded, 0) AS runs_conceded,
                coalesce(bo.legal_balls, 0) AS legal_balls,
                coalesce(bo.maidens, 0) AS maidens,
                coalesce(f.catches, 0) AS catches,
                coalesce(f.stumpings, 0) AS stumpings,
                coalesce(f.run_outs, 0) AS run_outs,
                coalesce(f.run_out_assists, 0) AS run_out_assists,
                m.player_of_match_awards,
                m.wins
            FROM matches m
            LEFT JOIN batting b ON b.player_id = m.player_id
            LEFT JOIN bowling bo ON bo.player_id = m.player_id
            LEFT JOIN fielding f ON f.player_id = m.player_id
        ),
        best AS (
            SELECT
                player_id,
                arg_max(wickets, wickets * 1000 - runs_conceded) AS best_wickets,
                arg_max(runs_conceded, wickets * 1000 - runs_conceded) AS best_runs
            FROM fact_bowling_innings
            WHERE wickets > 0
            {and_so}
            GROUP BY player_id
        )
        SELECT
            b.*,
            CASE WHEN b.dismissals > 0 THEN b.runs * 1.0 / b.dismissals END AS average,
            CASE WHEN b.balls_faced > 0 THEN b.runs * 100.0 / b.balls_faced END AS strike_rate,
            b.batting_innings - b.dismissals AS not_outs,
            CASE WHEN b.legal_balls > 0 THEN b.runs_conceded * 6.0 / b.legal_balls END AS economy,
            CASE WHEN b.wickets > 0 THEN b.runs_conceded * 1.0 / b.wickets END AS bowling_average,
            CASE WHEN b.wickets > 0 THEN b.legal_balls * 1.0 / b.wickets END AS bowling_strike_rate,
            CASE
                WHEN best.best_wickets IS NOT NULL THEN best.best_wickets || '/' || best.best_runs
            END AS best_bowling
        FROM base b
        LEFT JOIN best USING (player_id)
        """


def _career_by_league_view_sql(view_name: str, include_super_over: bool) -> str:
    where_so = "" if include_super_over else "WHERE NOT super_over"
    and_so = "" if include_super_over else "AND NOT super_over"
    return f"""
        CREATE OR REPLACE VIEW {view_name} AS
        WITH matches AS (
            SELECT
                player_id,
                any_value(player_name) AS player_name,
                league_id,
                count(*) AS matches,
                sum(cast(is_player_of_match AS INTEGER)) AS player_of_match_awards,
                sum(cast(won_match AS INTEGER)) AS wins
            FROM fact_player_match
            GROUP BY player_id, league_id
        ),
        batting AS (
            SELECT
                player_id,
                league_id,
                count(*) AS batting_innings,
                sum(runs) AS runs,
                sum(balls_faced) AS balls_faced,
                sum(cast(is_out AS INTEGER)) AS dismissals,
                count(*) FILTER (WHERE runs >= 50 AND runs < 100) AS fifties,
                count(*) FILTER (WHERE runs >= 100) AS hundreds,
                max(runs) AS high_score,
                sum(fours) AS fours,
                sum(sixes) AS sixes
            FROM fact_batting_innings
            {where_so}
            GROUP BY player_id, league_id
        ),
        bowling AS (
            SELECT
                player_id,
                league_id,
                count(*) AS bowling_innings,
                sum(wickets) AS wickets,
                sum(runs_conceded) AS runs_conceded,
                sum(legal_balls) AS legal_balls,
                sum(maidens) AS maidens
            FROM fact_bowling_innings
            {where_so}
            GROUP BY player_id, league_id
        ),
        fielding AS (
            SELECT
                player_id,
                league_id,
                sum(catches) AS catches,
                sum(stumpings) AS stumpings,
                sum(run_outs) AS run_outs,
                sum(run_out_assists) AS run_out_assists
            FROM fact_fielding_innings
            {where_so}
            GROUP BY player_id, league_id
        ),
        base AS (
            SELECT
                m.player_id,
                m.player_name,
                m.league_id,
                m.matches,
                coalesce(b.batting_innings, 0) AS batting_innings,
                coalesce(b.runs, 0) AS runs,
                coalesce(b.balls_faced, 0) AS balls_faced,
                coalesce(b.dismissals, 0) AS dismissals,
                coalesce(b.fifties, 0) AS fifties,
                coalesce(b.hundreds, 0) AS hundreds,
                coalesce(b.high_score, 0) AS high_score,
                coalesce(b.fours, 0) AS fours,
                coalesce(b.sixes, 0) AS sixes,
                coalesce(bo.bowling_innings, 0) AS bowling_innings,
                coalesce(bo.wickets, 0) AS wickets,
                coalesce(bo.runs_conceded, 0) AS runs_conceded,
                coalesce(bo.legal_balls, 0) AS legal_balls,
                coalesce(bo.maidens, 0) AS maidens,
                coalesce(f.catches, 0) AS catches,
                coalesce(f.stumpings, 0) AS stumpings,
                coalesce(f.run_outs, 0) AS run_outs,
                coalesce(f.run_out_assists, 0) AS run_out_assists,
                m.player_of_match_awards,
                m.wins
            FROM matches m
            LEFT JOIN batting b
                ON b.player_id = m.player_id AND b.league_id = m.league_id
            LEFT JOIN bowling bo
                ON bo.player_id = m.player_id AND bo.league_id = m.league_id
            LEFT JOIN fielding f
                ON f.player_id = m.player_id AND f.league_id = m.league_id
        ),
        best AS (
            SELECT
                player_id,
                league_id,
                arg_max(wickets, wickets * 1000 - runs_conceded) AS best_wickets,
                arg_max(runs_conceded, wickets * 1000 - runs_conceded) AS best_runs
            FROM fact_bowling_innings
            WHERE wickets > 0
            {and_so}
            GROUP BY player_id, league_id
        )
        SELECT
            b.*,
            dl.league_name,
            CASE WHEN b.dismissals > 0 THEN b.runs * 1.0 / b.dismissals END AS average,
            CASE WHEN b.balls_faced > 0 THEN b.runs * 100.0 / b.balls_faced END AS strike_rate,
            b.batting_innings - b.dismissals AS not_outs,
            CASE WHEN b.legal_balls > 0 THEN b.runs_conceded * 6.0 / b.legal_balls END AS economy,
            CASE WHEN b.wickets > 0 THEN b.runs_conceded * 1.0 / b.wickets END AS bowling_average,
            CASE WHEN b.wickets > 0 THEN b.legal_balls * 1.0 / b.wickets END AS bowling_strike_rate,
            CASE
                WHEN best.best_wickets IS NOT NULL THEN best.best_wickets || '/' || best.best_runs
            END AS best_bowling
        FROM base b
        LEFT JOIN best
            ON b.player_id = best.player_id AND b.league_id = best.league_id
        LEFT JOIN dim_league dl ON dl.league_id = b.league_id
        """


def build_views(con: duckdb.DuckDBPyConnection) -> None:
    for view_name, include_super_over in (
        ("v_player_career", False),
        ("v_player_career_with_super_over", True),
    ):
        con.execute(_career_view_sql(view_name, include_super_over))

    for view_name, include_super_over in (
        ("v_player_career_by_league", False),
        ("v_player_career_by_league_with_super_over", True),
    ):
        con.execute(_career_by_league_view_sql(view_name, include_super_over))

    con.execute(
        """
        CREATE OR REPLACE VIEW v_player_career_by_season AS
        WITH matches AS (
            SELECT
                pm.player_id,
                any_value(pm.player_name) AS player_name,
                pm.season_id,
                any_value(ds.season_label) AS season_label,
                any_value(ds.start_year) AS start_year,
                any_value(ds.end_year) AS end_year,
                count(*) AS matches
            FROM fact_player_match pm
            JOIN dim_season ds ON ds.season_id = pm.season_id
            GROUP BY pm.player_id, pm.season_id
        ),
        batting AS (
            SELECT
                player_id,
                season_id,
                count(*) AS batting_innings,
                sum(runs) AS runs,
                sum(balls_faced) AS balls_faced,
                sum(cast(is_out AS INTEGER)) AS dismissals,
                count(*) FILTER (WHERE runs >= 50 AND runs < 100) AS fifties,
                count(*) FILTER (WHERE runs >= 100) AS hundreds,
                max(runs) AS high_score,
                sum(fours) AS fours,
                sum(sixes) AS sixes
            FROM fact_batting_innings
            WHERE NOT super_over
            GROUP BY player_id, season_id
        ),
        bowling AS (
            SELECT
                player_id,
                season_id,
                count(*) AS bowling_innings,
                sum(wickets) AS wickets,
                sum(runs_conceded) AS runs_conceded,
                sum(legal_balls) AS legal_balls,
                sum(maidens) AS maidens
            FROM fact_bowling_innings
            WHERE NOT super_over
            GROUP BY player_id, season_id
        ),
        fielding AS (
            SELECT
                player_id,
                season_id,
                sum(catches) AS catches,
                sum(stumpings) AS stumpings,
                sum(run_outs) AS run_outs
            FROM fact_fielding_innings
            WHERE NOT super_over
            GROUP BY player_id, season_id
        )
        SELECT
            m.player_id,
            m.player_name,
            m.season_id,
            m.season_label,
            m.start_year,
            m.end_year,
            m.matches,
            coalesce(b.batting_innings, 0) AS batting_innings,
            coalesce(b.runs, 0) AS runs,
            coalesce(b.balls_faced, 0) AS balls_faced,
            coalesce(b.dismissals, 0) AS dismissals,
            coalesce(b.fifties, 0) AS fifties,
            coalesce(b.hundreds, 0) AS hundreds,
            coalesce(b.high_score, 0) AS high_score,
            coalesce(b.fours, 0) AS fours,
            coalesce(b.sixes, 0) AS sixes,
            coalesce(bo.bowling_innings, 0) AS bowling_innings,
            coalesce(bo.wickets, 0) AS wickets,
            coalesce(bo.runs_conceded, 0) AS runs_conceded,
            coalesce(bo.legal_balls, 0) AS legal_balls,
            coalesce(bo.maidens, 0) AS maidens,
            coalesce(f.catches, 0) AS catches,
            coalesce(f.stumpings, 0) AS stumpings,
            coalesce(f.run_outs, 0) AS run_outs,
            CASE WHEN coalesce(b.dismissals, 0) > 0
                THEN coalesce(b.runs, 0) * 1.0 / coalesce(b.dismissals, 0) END AS average,
            CASE WHEN coalesce(b.balls_faced, 0) > 0
                THEN coalesce(b.runs, 0) * 100.0 / coalesce(b.balls_faced, 0) END AS strike_rate,
            CASE WHEN coalesce(bo.legal_balls, 0) > 0
                THEN coalesce(bo.runs_conceded, 0) * 6.0 / coalesce(bo.legal_balls, 0) END AS economy,
            CASE WHEN coalesce(bo.wickets, 0) > 0
                THEN coalesce(bo.runs_conceded, 0) * 1.0 / coalesce(bo.wickets, 0) END AS bowling_average
        FROM matches m
        LEFT JOIN batting b
            ON b.player_id = m.player_id AND b.season_id = m.season_id
        LEFT JOIN bowling bo
            ON bo.player_id = m.player_id AND bo.season_id = m.season_id
        LEFT JOIN fielding f
            ON f.player_id = m.player_id AND f.season_id = m.season_id
        """
    )

    con.execute(
        """
        CREATE OR REPLACE VIEW v_player_career_by_opponent AS
        WITH matches AS (
            SELECT
                player_id,
                any_value(player_name) AS player_name,
                opponent,
                count(*) AS matches
            FROM fact_player_match
            GROUP BY player_id, opponent
        ),
        batting AS (
            SELECT
                pm.player_id,
                pm.opponent,
                count(*) AS batting_innings,
                sum(b.runs) AS runs,
                sum(b.balls_faced) AS balls_faced,
                sum(cast(b.is_out AS INTEGER)) AS dismissals,
                max(b.runs) AS high_score,
                count(*) FILTER (WHERE b.runs >= 50 AND b.runs < 100) AS fifties,
                count(*) FILTER (WHERE b.runs >= 100) AS hundreds
            FROM fact_batting_innings b
            JOIN fact_player_match pm
                ON pm.match_id = b.match_id AND pm.player_id = b.player_id
            WHERE NOT b.super_over
            GROUP BY pm.player_id, pm.opponent
        ),
        bowling AS (
            SELECT
                pm.player_id,
                pm.opponent,
                sum(b.wickets) AS wickets,
                sum(b.runs_conceded) AS runs_conceded,
                sum(b.legal_balls) AS legal_balls
            FROM fact_bowling_innings b
            JOIN fact_player_match pm
                ON pm.match_id = b.match_id AND pm.player_id = b.player_id
            WHERE NOT b.super_over
            GROUP BY pm.player_id, pm.opponent
        )
        SELECT
            m.player_id,
            m.player_name,
            m.opponent,
            m.matches,
            coalesce(b.batting_innings, 0) AS batting_innings,
            coalesce(b.runs, 0) AS runs,
            coalesce(b.balls_faced, 0) AS balls_faced,
            coalesce(b.dismissals, 0) AS dismissals,
            coalesce(b.high_score, 0) AS high_score,
            coalesce(b.fifties, 0) AS fifties,
            coalesce(b.hundreds, 0) AS hundreds,
            coalesce(bo.wickets, 0) AS wickets,
            coalesce(bo.runs_conceded, 0) AS runs_conceded,
            coalesce(bo.legal_balls, 0) AS legal_balls,
            CASE WHEN coalesce(b.dismissals, 0) > 0
                THEN coalesce(b.runs, 0) * 1.0 / coalesce(b.dismissals, 0) END AS average,
            CASE WHEN coalesce(b.balls_faced, 0) > 0
                THEN coalesce(b.runs, 0) * 100.0 / coalesce(b.balls_faced, 0) END AS strike_rate,
            CASE WHEN coalesce(bo.legal_balls, 0) > 0
                THEN coalesce(bo.runs_conceded, 0) * 6.0 / coalesce(bo.legal_balls, 0) END AS economy
        FROM matches m
        LEFT JOIN batting b
            ON b.player_id = m.player_id AND b.opponent = m.opponent
        LEFT JOIN bowling bo
            ON bo.player_id = m.player_id AND bo.opponent = m.opponent
        """
    )

    con.execute(
        """
        CREATE OR REPLACE VIEW v_player_career_by_venue AS
        WITH matches AS (
            SELECT
                player_id,
                any_value(player_name) AS player_name,
                venue_id,
                any_value(venue) AS venue_name,
                any_value(city) AS city,
                count(*) AS matches
            FROM fact_player_match
            GROUP BY player_id, venue_id
        ),
        batting AS (
            SELECT
                pm.player_id,
                pm.venue_id,
                sum(b.runs) AS runs,
                sum(b.balls_faced) AS balls_faced,
                sum(cast(b.is_out AS INTEGER)) AS dismissals,
                max(b.runs) AS high_score
            FROM fact_batting_innings b
            JOIN fact_player_match pm
                ON pm.match_id = b.match_id AND pm.player_id = b.player_id
            WHERE NOT b.super_over
            GROUP BY pm.player_id, pm.venue_id
        ),
        bowling AS (
            SELECT
                pm.player_id,
                pm.venue_id,
                sum(b.wickets) AS wickets,
                sum(b.runs_conceded) AS runs_conceded,
                sum(b.legal_balls) AS legal_balls
            FROM fact_bowling_innings b
            JOIN fact_player_match pm
                ON pm.match_id = b.match_id AND pm.player_id = b.player_id
            WHERE NOT b.super_over
            GROUP BY pm.player_id, pm.venue_id
        )
        SELECT
            m.player_id,
            m.player_name,
            m.venue_id,
            m.venue_name,
            m.city,
            m.matches,
            coalesce(b.runs, 0) AS runs,
            coalesce(b.balls_faced, 0) AS balls_faced,
            coalesce(b.dismissals, 0) AS dismissals,
            coalesce(b.high_score, 0) AS high_score,
            coalesce(bo.wickets, 0) AS wickets,
            coalesce(bo.runs_conceded, 0) AS runs_conceded,
            coalesce(bo.legal_balls, 0) AS legal_balls,
            CASE WHEN coalesce(b.dismissals, 0) > 0
                THEN coalesce(b.runs, 0) * 1.0 / coalesce(b.dismissals, 0) END AS average,
            CASE WHEN coalesce(b.balls_faced, 0) > 0
                THEN coalesce(b.runs, 0) * 100.0 / coalesce(b.balls_faced, 0) END AS strike_rate,
            CASE WHEN coalesce(bo.legal_balls, 0) > 0
                THEN coalesce(bo.runs_conceded, 0) * 6.0 / coalesce(bo.legal_balls, 0) END AS economy
        FROM matches m
        LEFT JOIN batting b
            ON b.player_id = m.player_id AND b.venue_id = m.venue_id
        LEFT JOIN bowling bo
            ON bo.player_id = m.player_id AND bo.venue_id = m.venue_id
        """
    )

    con.execute(
        """
        CREATE OR REPLACE VIEW v_player_dismissals AS
        SELECT
            player_id,
            any_value(player_name) AS player_name,
            dismissal_kind,
            count(*) AS dismissals
        FROM fact_batting_innings
        WHERE is_out AND NOT super_over
        GROUP BY player_id, dismissal_kind
        """
    )

    con.execute(
        """
        CREATE OR REPLACE VIEW v_player_phase_batting AS
        SELECT
            player_id,
            any_value(player_name) AS player_name,
            phase,
            count(*) AS innings,
            sum(runs) AS runs,
            sum(balls_faced) AS balls_faced,
            sum(fours) AS fours,
            sum(sixes) AS sixes,
            sum(dot_balls) AS dot_balls,
            CASE WHEN sum(balls_faced) > 0
                THEN sum(runs) * 100.0 / sum(balls_faced) END AS strike_rate
        FROM fact_phase_batting
        WHERE NOT super_over
        GROUP BY player_id, phase
        """
    )

    con.execute(
        """
        CREATE OR REPLACE VIEW v_player_phase_bowling AS
        SELECT
            player_id,
            any_value(player_name) AS player_name,
            phase,
            count(*) AS innings,
            sum(runs_conceded) AS runs_conceded,
            sum(legal_balls) AS legal_balls,
            sum(wickets) AS wickets,
            sum(dot_balls) AS dot_balls,
            CASE WHEN sum(legal_balls) > 0
                THEN sum(runs_conceded) * 6.0 / sum(legal_balls) END AS economy
        FROM fact_phase_bowling
        WHERE NOT super_over
        GROUP BY player_id, phase
        """
    )

    con.execute(
        """
        CREATE OR REPLACE VIEW v_batting_innings AS
        SELECT
            b.*,
            m.competition,
            m.stage,
            m.venue,
            m.city,
            m.winner,
            m.winner_id,
            m.method,
            m.decided_by
        FROM fact_batting_innings b
        JOIN fact_match m USING (match_id)
        """
    )

    con.execute(
        """
        CREATE OR REPLACE VIEW v_bowling_innings AS
        SELECT
            b.*,
            m.competition,
            m.stage,
            m.venue,
            m.city,
            m.winner,
            m.winner_id,
            m.method,
            m.decided_by
        FROM fact_bowling_innings b
        JOIN fact_match m USING (match_id)
        """
    )

    con.execute(
        """
        CREATE OR REPLACE VIEW v_match_summary AS
        SELECT
            m.match_id,
            m.match_date,
            m.season,
            m.competition,
            m.stage,
            m.venue,
            m.city,
            m.team1,
            m.team2,
            m.winner,
            m.outcome_type,
            m.decided_by,
            m.win_by_runs,
            m.win_by_wickets,
            m.method,
            m.super_over,
            m.player_of_match,
            i1.runs AS team1_runs,
            i1.wickets AS team1_wickets,
            i1.overs AS team1_overs,
            i2.runs AS team2_runs,
            i2.wickets AS team2_wickets,
            i2.overs AS team2_overs
        FROM fact_match m
        LEFT JOIN fact_innings i1
            ON i1.match_id = m.match_id
            AND i1.batting_team = m.team1
            AND NOT i1.super_over
        LEFT JOIN fact_innings i2
            ON i2.match_id = m.match_id
            AND i2.batting_team = m.team2
            AND NOT i2.super_over
        """
    )

    con.execute(
        """
        CREATE OR REPLACE VIEW v_team_summary AS
        WITH sides AS (
            SELECT match_id, team1 AS team, team2 AS opponent, winner_id, team1_id AS team_id, outcome_type FROM fact_match
            UNION ALL
            SELECT match_id, team2 AS team, team1 AS opponent, winner_id, team2_id AS team_id, outcome_type FROM fact_match
        ),
        summary AS (
            SELECT
                team_id,
                count(*) AS matches,
                count(*) FILTER (WHERE winner_id = team_id) AS wins,
                count(*) FILTER (WHERE winner_id IS NOT NULL AND winner_id <> team_id) AS losses,
                count(*) FILTER (WHERE winner_id IS NULL AND outcome_type = 'tie') AS ties,
                count(*) FILTER (WHERE winner_id IS NULL AND coalesce(outcome_type, '') <> 'tie') AS no_results,
                count(*) FILTER (WHERE winner_id = team_id) * 100.0 / count(*) AS win_percentage
            FROM sides
            GROUP BY team_id
        )
        SELECT
            s.team_id,
            dt.team_name AS team,
            s.matches,
            s.wins,
            s.losses,
            s.ties,
            s.no_results,
            s.win_percentage
        FROM summary AS s
        LEFT JOIN dim_team AS dt ON dt.team_id = s.team_id
        ORDER BY s.wins DESC, s.matches DESC
        """
    )

    con.execute(
        """
        CREATE OR REPLACE VIEW v_leaderboard_batting AS
        SELECT
            player_id,
            player_name,
            league_id,
            league_name,
            matches,
            batting_innings,
            runs,
            average,
            strike_rate,
            fifties,
            hundreds,
            high_score,
            not_outs
        FROM v_player_career_by_league
        WHERE batting_innings >= 20
        """
    )

    con.execute(
        """
        CREATE OR REPLACE VIEW v_leaderboard_bowling AS
        SELECT
            player_id,
            player_name,
            league_id,
            league_name,
            matches,
            bowling_innings,
            wickets,
            economy,
            bowling_average,
            bowling_strike_rate,
            best_bowling,
            maidens
        FROM v_player_career_by_league
        WHERE wickets >= 10
        """
    )
    log("built serving views")


def create_indexes(con: duckdb.DuckDBPyConnection) -> None:
    for statement in (
        "CREATE INDEX IF NOT EXISTS idx_delivery_match ON fact_delivery(match_id)",
        "CREATE INDEX IF NOT EXISTS idx_batting_player ON fact_batting_innings(player_id)",
        "CREATE INDEX IF NOT EXISTS idx_bowling_player ON fact_bowling_innings(player_id)",
        "CREATE INDEX IF NOT EXISTS idx_player_match_player ON fact_player_match(player_id)",
        "CREATE INDEX IF NOT EXISTS idx_wicket_match ON fact_wicket(match_id)",
    ):
        con.execute(statement)
    log("created indexes")


def export_marts(con: duckdb.DuckDBPyConnection, include_deliveries: bool = False) -> None:
    MARTS_DIR.mkdir(parents=True, exist_ok=True)
    for old in MARTS_DIR.glob("*.parquet"):
        old.unlink()
    tables = [
        "dim_player",
        "dim_team",
        "dim_league",
        "dim_season",
        "dim_venue",
        "dim_date",
        "dim_phase",
        "dim_dismissal",
        "fact_match",
        "fact_innings",
        "fact_batting_innings",
        "fact_bowling_innings",
        "fact_fielding_innings",
        "fact_player_match",
        "fact_team_match",
        "fact_phase_batting",
        "fact_phase_bowling",
        "v_player_career",
        "v_player_career_by_league",
        "v_player_career_by_season",
        "v_player_dismissals",
        "v_player_phase_batting",
        "v_player_phase_bowling",
        "v_batting_innings",
        "v_bowling_innings",
        "v_match_summary",
        "v_team_summary",
        "v_leaderboard_batting",
        "v_leaderboard_bowling",
    ]
    if include_deliveries:
        tables.append("fact_delivery")
    for table in tables:
        target = (MARTS_DIR / f"{table}.parquet").as_posix()
        con.execute(f"COPY (SELECT * FROM {table}) TO '{target}' (FORMAT PARQUET)")
    log(f"exported {len(tables)} Parquet marts to {MARTS_DIR}")


def export_powerbi_csv(con: duckdb.DuckDBPyConnection) -> None:
    """Write the 10 CSV copies loaded by the Power BI semantic model from the marts."""
    POWERBI_CSV_DIR.mkdir(parents=True, exist_ok=True)
    for old in POWERBI_CSV_DIR.glob("*.csv"):
        old.unlink()
    for table in POWERBI_TABLES:
        source = (MARTS_DIR / f"{table}.parquet").as_posix().replace("'", "''")
        target = (POWERBI_CSV_DIR / f"{table}.csv").as_posix().replace("'", "''")
        con.execute(
            f"COPY (SELECT * FROM read_parquet('{source}')) TO '{target}' (FORMAT CSV, HEADER)"
        )
    log(f"exported {len(POWERBI_TABLES)} Power BI CSV tables to {POWERBI_CSV_DIR}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Aggregate Cricsheet facts into DuckDB")
    parser.add_argument("--skip-marts", action="store_true", help="Do not export Power BI Parquet marts")
    parser.add_argument(
        "--include-deliveries",
        action="store_true",
        help="Include the 1.1M-row delivery fact in the Power BI marts",
    )
    parser.add_argument(
        "--powerbi-csv",
        action="store_true",
        help="Also refresh the 10 Power BI model CSV copies from the Parquet marts",
    )
    args = parser.parse_args()

    ensure_dirs()
    if DB_PATH.exists():
        DB_PATH.unlink()
    con = duckdb.connect(str(DB_PATH))
    con.execute("PRAGMA threads=4")
    started = time.time()
    register_raw_views(con)
    build_dimensions(con)
    build_match_and_innings(con)
    build_batting_fact(con)
    build_bowling_fact(con)
    build_fielding_fact(con)
    build_player_match_fact(con)
    build_team_match_fact(con)
    build_phase_facts(con)
    build_views(con)
    create_indexes(con)
    if not args.skip_marts:
        export_marts(con, include_deliveries=args.include_deliveries)
    if args.powerbi_csv:
        export_powerbi_csv(con)
    log(f"done in {time.time() - started:.1f}s")
    con.close()

