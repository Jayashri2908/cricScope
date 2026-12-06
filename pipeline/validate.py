"""Validate the parsed Cricsheet facts against known match scorecards.

Run after ``python -m pipeline.parse``:

    python -m pipeline.validate

The checks are deliberately a mix of structural invariants (row counts,
uniqueness, reconciliation) and known results from the 2024 and 2026 T20 World
Cups plus the 2025 IPL final. They catch the errors that matter most in a
cricket pipeline: wrong totals, wrong wicket credit, and broken joins.
"""

from __future__ import annotations

import sys
from dataclasses import dataclass
from pathlib import Path

import duckdb

from .config import INTERIM_DIR


@dataclass
class Check:
    name: str
    ok: bool
    detail: str = ""


def _query(con: duckdb.DuckDBPyConnection, sql: str):
    return con.execute(sql).fetchall()


def validate(interim_dir: Path = INTERIM_DIR) -> list[Check]:
    if not (interim_dir / "fact_match.parquet").is_file():
        raise FileNotFoundError(f"missing parsed facts in {interim_dir}; run python -m pipeline.parse")

    con = duckdb.connect()
    p = interim_dir.as_posix()
    checks: list[Check] = []

    def check(name: str, ok: bool, detail: str = "") -> None:
        checks.append(Check(name, bool(ok), detail))

    matches, innings, deliveries, wickets, players = _query(
        con,
        f"""
        SELECT
          (SELECT count(*) FROM read_parquet('{p}/fact_match.parquet')),
          (SELECT count(*) FROM read_parquet('{p}/fact_innings.parquet')),
          (SELECT count(*) FROM read_parquet('{p}/fact_delivery.parquet')),
          (SELECT count(*) FROM read_parquet('{p}/fact_wicket.parquet')),
          (SELECT count(*) FROM read_parquet('{p}/dim_player.parquet'))
        """,
    )[0]
    check("matches parsed", matches > 0, f"{matches:,}")
    check("innings parsed", innings > 0, f"{innings:,}")
    check("deliveries parsed", deliveries > 0, f"{deliveries:,}")
    check("wickets parsed", wickets > 0, f"{wickets:,}")
    check("players in register", players > 0, f"{players:,}")

    duplicate_deliveries = _query(
        con,
        f"SELECT count(*) - count(DISTINCT delivery_id) FROM read_parquet('{p}/fact_delivery.parquet')",
    )[0][0]
    check("delivery IDs unique", duplicate_deliveries == 0, f"{duplicate_deliveries} duplicates")

    null_players = _query(
        con,
        f"""
        SELECT count(*) FROM read_parquet('{p}/fact_delivery.parquet')
        WHERE batter_id IS NULL OR bowler_id IS NULL
        """,
    )[0][0]
    check("batter and bowler IDs present", null_players == 0, f"{null_players} missing")

    bad_reconciliation = _query(
        con,
        f"""
        WITH d AS (
          SELECT match_id, sum(runs_total) runs,
                 sum(CASE WHEN is_legal_ball THEN 1 ELSE 0 END) legal,
                 count(*) balls
          FROM read_parquet('{p}/fact_delivery.parquet') GROUP BY 1
        ), i AS (
          SELECT match_id, sum(runs) runs, sum(legal_balls) legal
          FROM read_parquet('{p}/fact_innings.parquet') GROUP BY 1
        ), m AS (
          SELECT match_id, total_runs, total_legal_balls, total_deliveries
          FROM read_parquet('{p}/fact_match.parquet')
        )
        SELECT count(*) FROM d JOIN i USING(match_id) JOIN m USING(match_id)
        WHERE d.runs <> i.runs OR d.runs <> m.total_runs
           OR d.legal <> i.legal OR d.legal <> m.total_legal_balls
           OR d.balls <> m.total_deliveries
        """,
    )[0][0]
    check("innings and match totals reconcile", bad_reconciliation == 0, f"{bad_reconciliation} bad matches")

    bad_bowler_runs = _query(
        con,
        f"""
        SELECT count(*) FROM read_parquet('{p}/fact_delivery.parquet')
        WHERE bowler_runs <> runs_total - extras_byes - extras_legbyes - extras_penalty
        """,
    )[0][0]
    check("bowler runs exclude byes, leg-byes and penalties", bad_bowler_runs == 0, f"{bad_bowler_runs} bad balls")

    # Known scorecards. (match_id, [(team, runs, wickets), ...], winner, margin)
    known_matches = [
        (
            "1415755",
            [("India", 176, 7), ("South Africa", 169, 8)],
            "India",
            "runs",
            7,
        ),
        (
            "1512773",
            [("India", 255, 5), ("New Zealand", 159, 10)],
            "India",
            "runs",
            96,
        ),
        (
            "1473511",
            [("Royal Challengers Bengaluru", 190, 9), ("Punjab Kings", 184, 7)],
            "Royal Challengers Bengaluru",
            "runs",
            6,
        ),
    ]
    for match_id, expected_innings, winner, decided_by, margin in known_matches:
        row = _query(
            con,
            f"""
            SELECT winner, decided_by, win_by_runs, win_by_wickets
            FROM read_parquet('{p}/fact_match.parquet') WHERE match_id = '{match_id}'
            """,
        )
        if not row:
            check(f"known match {match_id} present", False, "missing")
            continue
        actual_winner, actual_decided_by, by_runs, by_wickets = row[0]
        check(
            f"match {match_id} outcome",
            actual_winner == winner
            and actual_decided_by == decided_by
            and (by_runs if decided_by == "runs" else by_wickets) == margin,
            f"{actual_winner} by {by_runs or by_wickets} {actual_decided_by}",
        )
        actual_innings = _query(
            con,
            f"""
            SELECT batting_team, runs, wickets
            FROM read_parquet('{p}/fact_innings.parquet')
            WHERE match_id = '{match_id}' ORDER BY innings_number
            """,
        )
        check(
            f"match {match_id} innings",
            actual_innings == expected_innings,
            f"{actual_innings}",
        )

    # 2026 World Cup leaders, matching the published results.
    top_run = _query(
        con,
        f"""
        SELECT d.batter_name, sum(d.runs_batter) runs
        FROM read_parquet('{p}/fact_delivery.parquet') d
        JOIN read_parquet('{p}/fact_match.parquet') m USING(match_id)
        WHERE m.competition = 'ICC Men''s T20 World Cup'
          AND m.season = '2025/26'
          AND NOT d.super_over
        GROUP BY 1 ORDER BY runs DESC LIMIT 1
        """,
    )
    check(
        "2026 World Cup top run scorer",
        bool(top_run) and top_run[0][1] == 383,
        f"{top_run[0] if top_run else 'none'}",
    )

    top_wickets = _query(
        con,
        f"""
        SELECT w.bowler_name, count(*) wickets
        FROM read_parquet('{p}/fact_wicket.parquet') w
        JOIN read_parquet('{p}/fact_match.parquet') m USING(match_id)
        WHERE m.competition = 'ICC Men''s T20 World Cup'
          AND m.season = '2025/26'
          AND w.is_bowler_wicket
          AND NOT w.super_over
        GROUP BY 1 ORDER BY wickets DESC, bowler_name
        """,
    )
    leading = {name: count for name, count in top_wickets[:2]}
    check(
        "2026 World Cup leading wicket-takers",
        len(top_wickets) >= 2 and set(leading.values()) == {14},
        f"{top_wickets[:2]}",
    )

    super_over_matches = _query(
        con,
        f"SELECT count(*) FROM read_parquet('{p}/fact_match.parquet') WHERE super_over",
    )[0][0]
    check("super-over matches detected", super_over_matches > 0, f"{super_over_matches}")

    known_super_over = _query(
        con,
        f"""
        SELECT innings_count, super_over, winner, decided_by
        FROM read_parquet('{p}/fact_match.parquet') WHERE match_id = '1187669'
        """,
    )
    check(
        "2019 England v New Zealand super over",
        bool(known_super_over)
        and known_super_over[0][1] is True
        and known_super_over[0][2] == "England"
        and known_super_over[0][3] == "super_over",
        f"{known_super_over[0] if known_super_over else 'missing'}",
    )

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
