"""Aggregate SQL and serving-view tests.

The in-memory tests build a tiny DuckDB from minimal fact tables and exercise
the production SQL directly. The integration test runs against the built
database when it exists.
"""

from __future__ import annotations

import duckdb
import pytest

from pipeline.aggregate import (
    DB_PATH,
    _career_by_league_view_sql,
    _career_view_sql,
    build_bowling_fact,
)
from pipeline.validate_aggregate import validate as validate_aggregate


def _delivery(
    match_id: str,
    bowler_id: str,
    over_number: int,
    *,
    innings_number: int = 1,
    bowler_runs: int = 0,
    is_legal_ball: bool = True,
    super_over: bool = False,
    is_wide: bool = False,
    is_no_ball: bool = False,
) -> tuple:
    return (
        match_id,
        innings_number,
        bowler_id,
        bowler_id,
        "Team B" if bowler_id != "T2" else "Team A",
        "Team A" if bowler_id != "T2" else "Team B",
        "t20i_male",
        "t20i-male-2024",
        None,
        None,
        super_over,
        over_number,
        bowler_runs,
        is_legal_ball,
        int(is_wide),
        int(is_no_ball),
        int(is_legal_ball and bowler_runs == 0),
        False,
        False,
    )


def test_maiden_rule_excludes_super_overs_and_incomplete_overs() -> None:
    con = duckdb.connect()
    con.execute(
        """
        CREATE TABLE fact_delivery (
            match_id VARCHAR, innings_number INTEGER, bowler_id VARCHAR,
            bowler_name VARCHAR, bowling_team VARCHAR, batting_team VARCHAR,
            league_id VARCHAR, season_id VARCHAR, match_date DATE,
            date_key INTEGER, super_over BOOLEAN, over_number INTEGER,
            bowler_runs INTEGER, is_legal_ball BOOLEAN, extras_wides INTEGER,
            extras_noballs INTEGER, is_dot_ball BOOLEAN, is_four BOOLEAN,
            is_six BOOLEAN
        )
        """
    )
    con.execute(
        """
        CREATE TABLE fact_wicket (
            match_id VARCHAR, innings_number INTEGER, bowler_id VARCHAR,
            is_bowler_wicket BOOLEAN
        )
        """
    )
    rows: list[tuple] = []
    # m1, innings 1, bowler "T1": over 1 complete, 0 runs (maiden, with a wicket);
    # over 2 has a wide so 5 legal balls and 1 run; over 3 concedes a run.
    rows += [_delivery("m1", "T1", 1) for _ in range(6)]
    rows += [_delivery("m1", "T1", 2) for _ in range(5)]
    rows.append(_delivery("m1", "T1", 2, bowler_runs=1, is_legal_ball=False, is_wide=True))
    rows += [_delivery("m1", "T1", 3, bowler_runs=0) for _ in range(5)]
    rows.append(_delivery("m1", "T1", 3, bowler_runs=1))
    # m2: complete 0-run over inside a Super Over must not count as a maiden.
    rows += [_delivery("m2", "T2", 1, super_over=True) for _ in range(6)]
    # m3: incomplete over of 5 legal balls is not a maiden.
    rows += [_delivery("m3", "T1", 1) for _ in range(5)]

    con.executemany(
        "INSERT INTO fact_delivery VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        rows,
    )
    con.execute(
        "INSERT INTO fact_wicket VALUES ('m1', 1, 'T1', true), ('m1', 1, 'T1', false)"
    )
    build_bowling_fact(con)

    stats = {
        (row[0], row[1], row[2]): row[3:]
        for row in con.execute(
            """
            SELECT match_id, player_id, super_over, maidens, wickets, legal_balls
            FROM fact_bowling_innings
            """
        ).fetchall()
    }
    assert stats[("m1", "T1", False)] == (1, 1, 17)
    assert stats[("m2", "T2", True)] == (0, 0, 6)
    assert stats[("m3", "T1", False)] == (0, 0, 5)

    con.close()


def _build_career_fixture() -> duckdb.DuckDBPyConnection:
    con = duckdb.connect()
    con.execute(
        """
        CREATE TABLE fact_player_match (
            player_id VARCHAR, player_name VARCHAR, league_id VARCHAR,
            is_player_of_match BOOLEAN, won_match BOOLEAN
        );
        CREATE TABLE fact_batting_innings (
            player_id VARCHAR, league_id VARCHAR, super_over BOOLEAN,
            runs INTEGER, balls_faced INTEGER, is_out BOOLEAN,
            fours INTEGER, sixes INTEGER
        );
        CREATE TABLE fact_bowling_innings (
            player_id VARCHAR, league_id VARCHAR, super_over BOOLEAN,
            wickets INTEGER, runs_conceded INTEGER, legal_balls INTEGER,
            maidens INTEGER
        );
        CREATE TABLE fact_fielding_innings (
            player_id VARCHAR, league_id VARCHAR, super_over BOOLEAN,
            catches INTEGER, stumpings INTEGER, run_outs INTEGER,
            run_out_assists INTEGER
        );
        CREATE TABLE dim_league (league_id VARCHAR, league_name VARCHAR);
        """
    )
    con.execute(
        """
        INSERT INTO fact_player_match VALUES
            ('p1', 'Test Player', 't20i_male', true, true),
            ('p1', 'Test Player', 'ipl', false, false);
        INSERT INTO dim_league VALUES ('t20i_male', 'T20I'), ('ipl', 'IPL');
        INSERT INTO fact_batting_innings VALUES
            ('p1', 't20i_male', false, 50, 40, false, 5, 1),
            ('p1', 't20i_male', true, 10, 5, true, 1, 0),
            ('p1', 'ipl', false, 30, 25, true, 2, 0);
        INSERT INTO fact_bowling_innings VALUES
            ('p1', 't20i_male', false, 2, 10, 12, 1),
            ('p1', 't20i_male', true, 1, 5, 6, 0),
            ('p1', 'ipl', false, 0, 20, 12, 0);
        INSERT INTO fact_fielding_innings VALUES
            ('p1', 't20i_male', false, 1, 0, 0, 0),
            ('p1', 't20i_male', true, 1, 0, 0, 0),
            ('p1', 'ipl', false, 0, 0, 1, 0);
        """
    )
    return con


def test_career_views_exclude_super_overs_by_default() -> None:
    con = _build_career_fixture()
    con.execute(_career_view_sql("v_player_career", False))
    con.execute(_career_view_sql("v_player_career_with_super_over", True))
    con.execute(_career_by_league_view_sql("v_player_career_by_league", False))
    con.execute(_career_by_league_view_sql("v_player_career_by_league_with_super_over", True))

    cols = (
        "matches, batting_innings, runs, balls_faced, dismissals, fifties, hundreds, "
        "high_score, fours, sixes, bowling_innings, wickets, runs_conceded, legal_balls, "
        "maidens, catches, stumpings, run_outs, player_of_match_awards, wins, "
        "average, strike_rate, not_outs, economy, best_bowling"
    )
    default = con.execute(f"SELECT {cols} FROM v_player_career WHERE player_id = 'p1'").fetchone()
    with_so = con.execute(
        f"SELECT {cols} FROM v_player_career_with_super_over WHERE player_id = 'p1'"
    ).fetchone()

    assert default[:20] == (
        2, 2, 80, 65, 1, 1, 0, 50, 7, 1, 2, 2, 30, 24, 1, 1, 0, 1, 1, 1
    )
    assert default[20] == pytest.approx(80.0)
    assert default[21] == pytest.approx(80 * 100 / 65)
    assert default[22] == 1
    assert default[23] == pytest.approx(7.5)
    assert default[24] == "2/10"

    assert with_so[:20] == (
        2, 3, 90, 70, 2, 1, 0, 50, 8, 1, 3, 3, 35, 30, 1, 2, 0, 1, 1, 1
    )
    assert with_so[22] == 1
    assert with_so[24] == "2/10"

    default_leagues = {
        row[0]: row[1:]
        for row in con.execute(
            """
            SELECT league_id, matches, runs, wickets, maidens, catches, league_name, best_bowling
            FROM v_player_career_by_league WHERE player_id = 'p1'
            """
        ).fetchall()
    }
    assert default_leagues["t20i_male"] == (1, 50, 2, 1, 1, "T20I", "2/10")
    assert default_leagues["ipl"] == (1, 30, 0, 0, 0, "IPL", None)

    with_so_leagues = {
        row[0]: row[1:]
        for row in con.execute(
            """
            SELECT league_id, matches, runs, wickets, catches
            FROM v_player_career_by_league_with_super_over WHERE player_id = 'p1'
            """
        ).fetchall()
    }
    assert with_so_leagues["t20i_male"] == (1, 60, 3, 2)
    assert with_so_leagues["ipl"] == (1, 30, 0, 0)

    con.close()


@pytest.mark.skipif(not DB_PATH.exists(), reason="built DuckDB database not present")
def test_built_database_passes_validators_and_team_match_invariants() -> None:
    checks = validate_aggregate(DB_PATH)
    failed = [check.name for check in checks if not check.ok]
    assert not failed, f"failed aggregate checks: {failed}"

    con = duckdb.connect(str(DB_PATH), read_only=True)
    matches = con.execute("SELECT count(*) FROM fact_match").fetchone()[0]
    team_rows = con.execute("SELECT count(*) FROM fact_team_match").fetchone()[0]
    assert team_rows == matches * 2

    reg_runs = con.execute(
        """
        SELECT (SELECT sum(runs) FROM v_player_career),
               (SELECT sum(runs) FROM fact_batting_innings WHERE NOT super_over),
               (SELECT sum(runs) FROM v_player_career_with_super_over),
               (SELECT sum(runs) FROM fact_batting_innings)
        """
    ).fetchone()
    assert reg_runs[0] == reg_runs[1]
    assert reg_runs[2] == reg_runs[3]
    assert reg_runs[3] > reg_runs[1]

    super_over_maidens = con.execute(
        "SELECT count(*) FROM fact_bowling_innings WHERE super_over AND maidens > 0"
    ).fetchone()[0]
    assert super_over_maidens == 0
    con.close()
