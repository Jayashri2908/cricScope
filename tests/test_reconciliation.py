"""Reconciliation tests: match, innings and delivery totals agree."""

from __future__ import annotations

from pathlib import Path

from test_scoring_rules import ball, make_match, over

from pipeline.parse import parse_match


def test_match_innings_delivery_reconciliation(tmp_path: Path) -> None:
    first_innings = {
        "team": "A",
        "overs": [
            over(
                0,
                [
                    ball(extras={"wides": 1}),
                    ball(runs_batter=2, extras={"noballs": 1}),
                    ball(runs_batter=4),
                    ball(extras={"byes": 2}),
                    ball(extras={"legbyes": 1}),
                    ball(
                        wickets=[{"kind": "bowled", "player_out": "A Batter"}],
                    ),
                    ball(runs_batter=6),
                ],
            ),
            over(
                1,
                [
                    ball(
                        wickets=[
                            {
                                "kind": "run out",
                                "player_out": "D Runner",
                                "fielders": [{"name": "C Keeper"}],
                            }
                        ],
                    ),
                    ball(extras={"penalty": 5}),
                ],
            ),
        ],
    }
    second_innings = {
        "team": "B",
        "target": {"overs": 20, "runs": 25},
        "overs": [
            over(
                0,
                [
                    ball(
                        "D Runner",
                        "A Batter",
                        "A Batter",
                        runs_batter=4,
                        extras={"wides": 2},
                    ),
                    ball("D Runner", "A Batter", "A Batter", runs_batter=6),
                    ball(
                        "D Runner",
                        "A Batter",
                        "A Batter",
                        wickets=[
                            {
                                "kind": "caught",
                                "player_out": "D Runner",
                                "fielders": [{"name": "C Keeper"}],
                            }
                        ],
                    ),
                ],
            )
        ],
    }
    path = make_match(
        tmp_path,
        name="reconciliation",
        innings=[first_innings, second_innings],
        outcome={"winner": "A", "by": {"runs": 9}},
    )
    match, innings, deliveries, wickets = parse_match(path, "t20i_male", {})

    # Innings vs deliveries
    for index, innings_row in enumerate(innings, start=1):
        rows = [row for row in deliveries if row["innings_number"] == index]
        assert innings_row["runs"] == sum(row["runs_total"] for row in rows)
        assert innings_row["legal_balls"] == sum(int(row["is_legal_ball"]) for row in rows)
        assert innings_row["extras"] == sum(row["runs_extras"] for row in rows)
        assert innings_row["wides"] == sum(row["extras_wides"] for row in rows)
        assert innings_row["noballs"] == sum(row["extras_noballs"] for row in rows)
        assert innings_row["byes"] == sum(row["extras_byes"] for row in rows)
        assert innings_row["legbyes"] == sum(row["extras_legbyes"] for row in rows)
        assert innings_row["penalty"] == sum(row["extras_penalty"] for row in rows)
        assert innings_row["fours"] == sum(int(row["is_four"]) for row in rows)
        assert innings_row["sixes"] == sum(int(row["is_six"]) for row in rows)
        assert innings_row["dot_balls"] == sum(int(row["is_dot_ball"]) for row in rows)
        team_wickets = sum(
            1
            for wicket in wickets
            if wicket["innings_number"] == index and wicket["team_wicket"]
        )
        assert innings_row["wickets"] == team_wickets

        # Running totals are monotonic and match the running sum of deliveries.
        running = 0
        for row in rows:
            running += row["runs_total"]
            assert row["innings_runs_after"] == running

    # Match vs innings and deliveries
    assert match["total_runs"] == sum(row["runs"] for row in innings) == sum(
        row["runs_total"] for row in deliveries
    )
    assert match["total_wickets"] == sum(row["wickets"] for row in innings)
    assert match["total_legal_balls"] == sum(row["legal_balls"] for row in innings)
    assert match["total_deliveries"] == len(deliveries)
    assert match["innings_count"] == len(innings)

    # Extras reconcile: runs_total = batter runs + extras on every ball
    for row in deliveries:
        assert row["runs_total"] == row["runs_batter"] + row["runs_extras"]
        assert row["bowler_runs"] == (
            row["runs_batter"] + row["extras_wides"] + row["extras_noballs"]
        )

    # Unique delivery IDs, one per delivery, and one wicket per wicket record.
    assert len({row["delivery_id"] for row in deliveries}) == len(deliveries)
    assert len(wickets) == 3
    assert match["win_by_runs"] == 9
    assert match["total_runs"] == 34


def test_super_over_innings_reconcile_separately(tmp_path: Path) -> None:
    def super_over_innings(team: str, runs: int) -> dict:
        balls = [ball(runs_batter=1) for _ in range(runs)]
        balls.extend(ball() for _ in range(6 - runs))
        return {"team": team, "super_over": True, "overs": [over(0, balls)]}

    def regulation_innings(team: str) -> dict:
        balls = [ball(runs_batter=1 if index < 3 else 0) for index in range(6)]
        return {"team": team, "overs": [over(0, balls)]}

    regulation_a = regulation_innings("A")
    regulation_b = regulation_innings("B")
    path = make_match(
        tmp_path,
        name="super-over",
        innings=[
            regulation_a,
            regulation_b,
            super_over_innings("A", 2),
            super_over_innings("B", 1),
        ],
        outcome={"result": "tie", "eliminator": "A"},
    )
    match, innings, deliveries, wickets = parse_match(path, "t20i_male", {})

    regulation = [row for row in deliveries if not row["super_over"]]
    super_over = [row for row in deliveries if row["super_over"]]
    assert len(regulation) == 12
    assert len(super_over) == 12
    assert sum(row["runs_total"] for row in regulation) == 6
    assert sum(row["runs_total"] for row in super_over) == 3
    assert match["total_runs"] == sum(row["runs_total"] for row in deliveries) == 9
    assert [row["super_over"] for row in innings] == [False, False, True, True]
    assert sum(row["runs"] for row in innings if row["super_over"]) == 3
    assert match["super_over"] is True
    assert match["decided_by"] == "super_over"
    assert match["winner"] == "A"
    assert wickets == []
