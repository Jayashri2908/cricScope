"""Validate the DuckDB analytics layer built by ``pipeline.aggregate``.

Run after ``python -m pipeline.aggregate``:

    python -m pipeline.validate_aggregate

The checks cover row counts, join integrity, run reconciliation across the
fact tables, split-season labels, canonical team names, known finals, and the
published 2026 World Cup leaderboards.
"""

from __future__ import annotations

import sys
from dataclasses import dataclass
from pathlib import Path

import duckdb

from .config import PROCESSED_DIR

DB_PATH = PROCESSED_DIR / "t20.duckdb"


@dataclass
class Check:
    name: str
    ok: bool
    detail: str = ""


def _one(con: duckdb.DuckDBPyConnection, sql: str):
    return con.execute(sql).fetchone()


def validate(db_path: Path = DB_PATH) -> list[Check]:
    if not db_path.is_file():
        raise FileNotFoundError(f"missing {db_path}; run python -m pipeline.aggregate")

    con = duckdb.connect(str(db_path), read_only=True)
    checks: list[Check] = []

    def check(name: str, ok: bool, detail: str = "") -> None:
        checks.append(Check(name, bool(ok), detail))

    counts = _one(
        con,
        """
        SELECT
          (SELECT count(*) FROM fact_match),
          (SELECT count(*) FROM fact_innings),
          (SELECT count(*) FROM fact_delivery),
          (SELECT count(*) FROM fact_wicket),
          (SELECT count(*) FROM fact_batting_innings),
          (SELECT count(*) FROM fact_bowling_innings),
          (SELECT count(*) FROM fact_fielding_innings),
          (SELECT count(*) FROM fact_player_match),
          (SELECT count(*) FROM fact_phase_batting),
          (SELECT count(*) FROM fact_phase_bowling),
          (SELECT count(*) FROM fact_team_match),
          (SELECT count(*) FROM dim_player),
          (SELECT count(*) FROM dim_team),
          (SELECT count(*) FROM dim_venue)
        """,
    )
    labels = (
        "matches",
        "innings",
        "deliveries",
        "wickets",
        "batting innings",
        "bowling innings",
        "fielding innings",
        "player-match rows",
        "phase batting",
        "phase bowling",
        "team-match rows",
        "players",
        "teams",
        "venues",
    )
    for label, value in zip(labels, counts, strict=True):
        check(f"{label} present", value and value > 0, f"{value:,}")

    duplicates = _one(
        con,
        """
        SELECT
          (SELECT count(*) - count(DISTINCT delivery_id) FROM fact_delivery),
          (SELECT count(*) - count(DISTINCT match_id) FROM fact_match),
          (SELECT count(*) - count(DISTINCT (match_id, player_id)) FROM fact_player_match),
          (SELECT count(*) - count(DISTINCT (match_id, team_id)) FROM fact_team_match),
          (SELECT count(*) - count(DISTINCT player_id) FROM dim_player)
        """,
    )
    for label, value in zip(
        ("delivery IDs", "match IDs", "player-match keys", "team-match keys", "player IDs"),
        duplicates,
        strict=True,
    ):
        check(f"{label} unique", value == 0, f"{value} duplicates")

    runs = _one(
        con,
        """
        SELECT
          (SELECT sum(total_runs) FROM fact_match),
          (SELECT sum(runs) FROM fact_innings),
          (SELECT sum(runs_total) FROM fact_delivery),
          (SELECT sum(runs) FROM fact_batting_innings),
          (SELECT sum(extras) FROM fact_innings),
          (SELECT sum(runs_conceded) FROM fact_bowling_innings),
          (SELECT sum(bowler_runs) FROM fact_delivery)
        """,
    )
    match_runs, innings_runs, delivery_runs, batting_runs, extras, bowling_runs, delivery_bowler_runs = runs
    check(
        "match, innings and delivery runs reconcile",
        match_runs == innings_runs == delivery_runs,
        f"{match_runs:,} / {innings_runs:,} / {delivery_runs:,}",
    )
    check(
        "batting runs plus extras equal total runs",
        batting_runs + extras == delivery_runs,
        f"{batting_runs:,} + {extras:,} = {batting_runs + extras:,}",
    )
    check(
        "bowling runs equal delivery bowler runs",
        bowling_runs == delivery_bowler_runs,
        f"{bowling_runs:,} / {delivery_bowler_runs:,}",
    )

    phase = _one(
        con,
        """
        SELECT
          (SELECT sum(runs) FROM fact_phase_batting),
          (SELECT sum(runs) FROM fact_batting_innings),
          (SELECT sum(wickets) FROM fact_phase_bowling),
          (SELECT sum(wickets) FROM fact_bowling_innings),
          (SELECT sum(legal_balls) FROM fact_phase_bowling),
          (SELECT sum(legal_balls) FROM fact_bowling_innings)
        """,
    )
    phase_bat_runs, bat_runs, phase_wkts, bowl_wkts, phase_balls, bowl_balls = phase
    check("phase batting runs reconcile", phase_bat_runs == bat_runs, f"{phase_bat_runs:,} / {bat_runs:,}")
    check("phase bowling wickets reconcile", phase_wkts == bowl_wkts, f"{phase_wkts:,} / {bowl_wkts:,}")
    check("phase bowling balls reconcile", phase_balls == bowl_balls, f"{phase_balls:,} / {bowl_balls:,}")

    bad_seasons = _one(
        con,
        """
        SELECT count(*) FROM dim_season
        WHERE contains(season_label, '/')
          AND end_year <> 2000 + try_cast(split_part(season_label, '/', 2) AS INTEGER)
        """,
    )[0]
    check("split-season end years are four-digit", bad_seasons == 0, f"{bad_seasons} bad seasons")
    check(
        "2025/26 season ends in 2026",
        _one(con, "SELECT end_year FROM dim_season WHERE season_label = '2025/26'") == (2026,),
    )

    old_team_names = _one(
        con,
        """
        SELECT count(*) FROM v_team_summary
        WHERE team IN ('Royal Challengers Bangalore', 'Kings XI Punjab', 'Delhi Daredevils')
        """,
    )[0]
    check("team summary uses canonical names", old_team_names == 0, f"{old_team_names} old names")
    check(
        "canonical RCB name present",
        _one(con, "SELECT count(*) FROM v_team_summary WHERE team = 'Royal Challengers Bengaluru'")[0] == 1,
    )

    orphan_teams = _one(
        con,
        """
        SELECT count(*) FROM fact_match m
        WHERE (m.team1_id IS NOT NULL AND m.team1_id NOT IN (SELECT team_id FROM dim_team))
           OR (m.team2_id IS NOT NULL AND m.team2_id NOT IN (SELECT team_id FROM dim_team))
           OR (m.winner_id IS NOT NULL AND m.winner_id NOT IN (SELECT team_id FROM dim_team))
           OR (m.toss_winner_id IS NOT NULL AND m.toss_winner_id NOT IN (SELECT team_id FROM dim_team))
        """,
    )[0]
    check("match team IDs resolve", orphan_teams == 0, f"{orphan_teams} orphans")

    orphan_dims = _one(
        con,
        """
        SELECT count(*) FROM fact_match m
        WHERE m.league_id NOT IN (SELECT league_id FROM dim_league)
           OR m.season_id NOT IN (SELECT season_id FROM dim_season)
           OR (m.venue_id IS NOT NULL AND m.venue_id NOT IN (SELECT venue_id FROM dim_venue))
           OR m.date_key NOT IN (SELECT date_key FROM dim_date)
        """,
    )[0]
    check("match league/season/venue/date IDs resolve", orphan_dims == 0, f"{orphan_dims} orphans")

    finals = {
        "1415755": ("2024", "India", "South Africa", 176, 7, 169, 8),
        "1512773": ("2025/26", "India", "New Zealand", 255, 5, 159, 10),
        "1473511": ("2025", "Royal Challengers Bengaluru", "Punjab Kings", 190, 9, 184, 7),
    }
    for match_id, expected in finals.items():
        row = _one(
            con,
            f"""
            SELECT season, team1, team2, team1_runs, team1_wickets, team2_runs, team2_wickets
            FROM v_match_summary WHERE match_id = '{match_id}'
            """,
        )
        check(f"final {match_id} scorecard", row == expected, f"{row}")

    top_run = _one(
        con,
        """
        SELECT b.player_name, sum(b.runs)
        FROM fact_batting_innings AS b
        JOIN fact_match AS m USING (match_id)
        WHERE m.season = '2025/26'
          AND m.competition = 'ICC Men''s T20 World Cup'
        GROUP BY 1 ORDER BY 2 DESC LIMIT 1
        """,
    )
    check(
        "2026 World Cup top run scorer",
        top_run is not None and top_run[0] == "Sahibzada Farhan" and top_run[1] == 383,
        f"{top_run}",
    )

    top_wickets = con.execute(
        """
        SELECT b.bowler_name, sum(b.wickets)
        FROM fact_bowling_innings AS b
        JOIN fact_match AS m USING (match_id)
        WHERE m.season = '2025/26'
          AND m.competition = 'ICC Men''s T20 World Cup'
        GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 2
        """
    ).fetchall()
    check(
        "2026 World Cup leading wicket-takers",
        len(top_wickets) == 2 and {row[1] for row in top_wickets} == {14},
        f"{top_wickets}",
    )

    team_rows = _one(
        con,
        """
        SELECT
          (SELECT count(*) FROM fact_team_match),
          (SELECT 2 * count(*) FROM fact_match),
          (SELECT count(*) FROM fact_team_match
             WHERE team_id IS NULL OR opponent_id IS NULL
                OR team_id NOT IN (SELECT team_id FROM dim_team)
                OR opponent_id NOT IN (SELECT team_id FROM dim_team)),
          (SELECT count(*) FROM fact_team_match WHERE team_id = opponent_id),
          (SELECT count(*) FROM fact_team_match ft
             JOIN fact_match m USING (match_id)
             WHERE NOT ((ft.team_id = m.team1_id AND ft.opponent_id = m.team2_id)
                     OR (ft.team_id = m.team2_id AND ft.opponent_id = m.team1_id))),
          (SELECT count(*) FROM fact_team_match WHERE won <> (result = 'W')),
          (SELECT count(*) FROM fact_team_match WHERE result IN ('NR', 'T') AND won)
        """,
    )
    team_count, expected_team_count, bad_team_ids, self_opponents, wrong_opponents, bad_won, won_non_win = team_rows
    check(
        "two team-match rows per match",
        team_count == expected_team_count,
        f"{team_count:,} / {expected_team_count:,}",
    )
    check("team-match team IDs resolve", bad_team_ids == 0, f"{bad_team_ids} orphans")
    check(
        "team-match opponents are the other side",
        self_opponents == 0 and wrong_opponents == 0,
        f"{self_opponents} self / {wrong_opponents} mismatched",
    )
    check(
        "team-match won flag matches result",
        bad_won == 0 and won_non_win == 0,
        f"{bad_won} mismatched / {won_non_win} non-win marked won",
    )

    result_rows = _one(
        con,
        """
        SELECT
          (SELECT count(*) FROM fact_team_match WHERE result = 'W'),
          (SELECT count(*) FROM fact_match WHERE outcome_type = 'win'),
          (SELECT count(*) FROM fact_team_match WHERE result = 'NR'),
          (SELECT 2 * count(*) FROM fact_match WHERE outcome_type = 'no_result'),
          (SELECT count(*) FROM fact_match x
             WHERE x.outcome_type = 'win'
               AND (SELECT count(*) FROM fact_team_match ft
                    WHERE ft.match_id = x.match_id AND ft.result = 'W') <> 1)
        """,
    )
    w_rows, wins, nr_rows, expected_nr, asymmetric = result_rows
    check(
        "one winning team-match row per decided match",
        w_rows == wins and asymmetric == 0,
        f"{w_rows:,} / {wins:,} wins, {asymmetric} asymmetric",
    )
    check("no-result rows cover both teams", nr_rows == expected_nr, f"{nr_rows:,} / {expected_nr:,}")

    team_sums = _one(
        con,
        """
        SELECT
          (SELECT sum(runs_for) FROM fact_team_match),
          (SELECT sum(runs_against) FROM fact_team_match),
          (SELECT sum(runs) FROM fact_innings WHERE NOT super_over),
          (SELECT sum(wickets_for) FROM fact_team_match),
          (SELECT sum(wickets) FROM fact_innings WHERE NOT super_over),
          (SELECT sum(balls_for) FROM fact_team_match),
          (SELECT sum(legal_balls) FROM fact_innings WHERE NOT super_over)
        """,
    )
    runs_for, runs_against, innings_runs_nso, wkts_for, innings_wkts_nso, balls_for, innings_balls_nso = team_sums
    check(
        "team-match runs reconcile with non-super-over innings",
        runs_for == runs_against == innings_runs_nso,
        f"{runs_for:,} / {runs_against:,} / {innings_runs_nso:,}",
    )
    check(
        "team-match wickets and balls reconcile",
        wkts_for == innings_wkts_nso and balls_for == innings_balls_nso,
        f"{wkts_for:,} wk / {innings_wkts_nso:,}, {balls_for:,} b / {innings_balls_nso:,}",
    )

    maiden_stats = _one(
        con,
        """
        SELECT
          (SELECT sum(maidens) FROM fact_bowling_innings),
          (SELECT count(*) FROM (
              SELECT match_id, innings_number, bowler_id, over_number
              FROM fact_delivery
              WHERE NOT super_over
              GROUP BY ALL
              HAVING sum(bowler_runs) = 0 AND sum(cast(is_legal_ball AS INTEGER)) = 6
          )),
          (SELECT count(*) FROM fact_bowling_innings WHERE super_over AND maidens > 0)
        """,
    )
    maiden_total, maiden_expected, so_maidens = maiden_stats
    check(
        "maidens exclude super overs (byes/leg-byes do not break a maiden)",
        maiden_total == maiden_expected and so_maidens == 0,
        f"{maiden_total:,} / {maiden_expected:,}, {so_maidens} in super overs",
    )

    career_stats = _one(
        con,
        """
        SELECT
          (SELECT sum(runs) FROM v_player_career),
          (SELECT sum(runs) FROM fact_batting_innings WHERE NOT super_over),
          (SELECT sum(runs) FROM v_player_career_with_super_over),
          (SELECT sum(runs) FROM fact_batting_innings),
          (SELECT sum(wickets) FROM v_player_career),
          (SELECT sum(wickets) FROM fact_bowling_innings WHERE NOT super_over),
          (SELECT sum(maidens) FROM v_player_career),
          (SELECT sum(maidens) FROM fact_bowling_innings WHERE NOT super_over)
        """,
    )
    (
        career_runs,
        regulation_runs,
        career_runs_all,
        all_runs,
        career_wkts,
        regulation_wkts,
        career_maidens,
        regulation_maidens,
    ) = career_stats
    check(
        "career views exclude super overs by default",
        career_runs == regulation_runs
        and career_wkts == regulation_wkts
        and career_maidens == regulation_maidens,
        f"{career_runs:,} runs / {regulation_runs:,}, {career_wkts:,} wk / {regulation_wkts:,}",
    )
    check(
        "opt-in super-over career view reconciles with facts",
        career_runs_all == all_runs and career_runs_all > career_runs,
        f"{career_runs_all:,} runs",
    )

    super_over_matches = _one(con, "SELECT count(*) FROM fact_match WHERE super_over")[0]
    check("super-over matches detected", super_over_matches > 0, f"{super_over_matches}")

    con.close()
    return checks


def main() -> None:
    checks = validate()
    width = max(len(check.name) for check in checks)
    failed = 0
    for check in checks:
        status = "PASS" if check.ok else "FAIL"
        if not check.ok:
            failed += 1
        print(f"[{status}] {check.name:<{width}}  {check.detail}")
    print(f"\n{len(checks) - failed}/{len(checks)} checks passed")
    if failed:
        sys.exit(1)


if __name__ == "__main__":
    main()
