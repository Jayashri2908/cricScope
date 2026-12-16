"""Scoring-rule unit tests for the Cricsheet parser."""

from __future__ import annotations

import json
from pathlib import Path

from pipeline.parse import parse_match

PEOPLE = {
    "A Batter": "p0000001",
    "B Bowler": "p0000002",
    "C Keeper": "p0000003",
    "D Runner": "p0000004",
    "E Fielder": "p0000005",
}


def ball(
    batter: str = "A Batter",
    bowler: str = "B Bowler",
    non_striker: str = "D Runner",
    *,
    runs_batter: int = 0,
    extras: dict[str, int] | None = None,
    wickets: list[dict] | None = None,
    non_boundary: bool = False,
) -> dict:
    extras = extras or {}
    return {
        "actual_delivery": "0.1",
        "batter": batter,
        "bowler": bowler,
        "non_striker": non_striker,
        "runs": {
            "batter": runs_batter,
            "extras": sum(extras.values()),
            "total": runs_batter + sum(extras.values()),
            "non_boundary": non_boundary,
        },
        **({"extras": extras} if extras else {}),
        **({"wickets": wickets} if wickets else {}),
    }


def make_match(
    tmp_path: Path,
    *,
    innings: list[dict],
    outcome: dict | None = None,
    method: str | None = None,
    name: str = "test-match",
) -> Path:
    outcome = dict(outcome or {"winner": "A", "by": {"runs": 5}})
    if method:
        outcome["method"] = method
    info = {
        "balls_per_over": 6,
        "dates": ["2024-06-01"],
        "event": {"name": "Test Series", "match_number": 1, "stage": "Group A"},
        "gender": "male",
        "match_type": "T20",
        "match_type_number": 123,
        "outcome": outcome,
        "overs": 20,
        "player_of_match": ["A Batter"],
        "players": {"A": list(PEOPLE), "B": list(PEOPLE)},
        "registry": {"people": PEOPLE, "venues": {"Test Ground": "v0000001"}},
        "season": "2024",
        "team_type": "international",
        "teams": ["A", "B"],
        "toss": {"decision": "bat", "winner": "A"},
        "venue": "Test Ground",
    }
    path = tmp_path / f"{name}.json"
    path.write_text(json.dumps({"meta": {}, "info": info, "innings": innings}), encoding="utf-8")
    return path


def over(number: int, deliveries: list[dict]) -> dict:
    return {"over": number, "deliveries": deliveries}


def test_retired_hurt_is_not_a_team_wicket_or_bowler_wicket(tmp_path: Path) -> None:
    innings = [
        {
            "team": "A",
            "overs": [
                over(
                    0,
                    [
                        ball(runs_batter=1),
                        ball(
                            wickets=[{"kind": "retired hurt", "player_out": "A Batter"}],
                        ),
                        ball(extras={"wides": 1}),
                    ],
                )
            ],
        }
    ]
    path = make_match(tmp_path, innings=innings)
    match, innings_rows, deliveries, wickets = parse_match(path, "t20i_male", {})

    assert len(wickets) == 1
    retired = wickets[0]
    assert retired["wicket_kind"] == "retired hurt"
    assert retired["team_wicket"] is False
    assert retired["is_bowler_wicket"] is False
    assert retired["player_out_id"] == "p0000001"
    assert innings_rows[0]["wickets"] == 0
    assert match["total_wickets"] == 0
    assert deliveries[1]["is_wicket"] is True
    assert match["total_runs"] == 2


def test_run_out_credit_and_fielder_ids(tmp_path: Path) -> None:
    innings = [
        {
            "team": "A",
            "overs": [
                over(
                    0,
                    [
                        ball(
                            wickets=[
                                {
                                    "kind": "run out",
                                    "player_out": "D Runner",
                                    "fielders": [{"name": "C Keeper"}, {"name": "E Fielder"}],
                                }
                            ],
                        )
                    ],
                )
            ],
        }
    ]
    path = make_match(tmp_path, innings=innings)
    match, innings_rows, _, wickets = parse_match(path, "t20i_male", {})

    assert len(wickets) == 1
    run_out = wickets[0]
    assert run_out["wicket_kind"] == "run out"
    assert run_out["team_wicket"] is True
    assert run_out["is_bowler_wicket"] is False
    assert run_out["fielder_1_id"] == "p0000003"
    assert run_out["fielder_2_id"] == "p0000005"
    assert run_out["fielder_3_id"] is None
    assert run_out["fielder_count"] == 2
    assert run_out["player_out_id"] == "p0000004"
    assert innings_rows[0]["wickets"] == 1
    assert match["total_wickets"] == 1


def test_caught_and_bowled_credits_bowler_wicket_and_catch(tmp_path: Path) -> None:
    innings = [
        {
            "team": "A",
            "overs": [
                over(
                    0,
                    [
                        ball(
                            wickets=[{"kind": "caught and bowled", "player_out": "A Batter"}],
                        )
                    ],
                )
            ],
        }
    ]
    path = make_match(tmp_path, innings=innings)
    match, innings_rows, deliveries, wickets = parse_match(path, "t20i_male", {})

    assert len(wickets) == 1
    caught = wickets[0]
    assert caught["wicket_kind"] == "caught and bowled"
    assert caught["is_bowler_wicket"] is True
    assert caught["team_wicket"] is True
    assert caught["fielder_1_id"] == "p0000002"
    assert caught["fielder_1_name"] == "B Bowler"
    assert caught["fielder_count"] == 1
    assert caught["player_out_id"] == "p0000001"
    assert deliveries[0]["is_wicket"] is True
    assert innings_rows[0]["wickets"] == 1
    assert match["total_wickets"] == 1


def test_non_boundary_overthrows_count_runs_but_not_four(tmp_path: Path) -> None:
    innings = [
        {
            "team": "A",
            "overs": [
                over(
                    0,
                    [
                        ball(runs_batter=4, non_boundary=True),
                        ball(runs_batter=4),
                        ball(runs_batter=6),
                    ],
                )
            ],
        }
    ]
    path = make_match(tmp_path, innings=innings)
    match, innings_rows, deliveries, _ = parse_match(path, "t20i_male", {})

    overthrow = deliveries[0]
    assert overthrow["runs_batter"] == 4
    assert overthrow["is_boundary"] is False
    assert overthrow["is_four"] is False
    assert overthrow["is_six"] is False
    assert deliveries[1]["is_four"] is True
    assert deliveries[2]["is_six"] is True
    assert innings_rows[0]["runs"] == 14
    assert innings_rows[0]["fours"] == 1
    assert innings_rows[0]["sixes"] == 1
    assert match["total_runs"] == 14


def test_leg_byes_are_legal_but_not_charged_to_bowler(tmp_path: Path) -> None:
    innings = [
        {
            "team": "A",
            "overs": [
                over(0, [ball(extras={"legbyes": 2}), ball(runs_batter=1)]),
            ],
        }
    ]
    path = make_match(tmp_path, innings=innings)
    match, innings_rows, deliveries, _ = parse_match(path, "t20i_male", {})

    legbye = deliveries[0]
    assert legbye["is_legal_ball"] is True
    assert legbye["is_dot_ball"] is False
    assert legbye["extras_legbyes"] == 2
    assert legbye["bowler_runs"] == 0
    assert legbye["runs_total"] == 2
    assert innings_rows[0]["extras"] == 2
    assert innings_rows[0]["legal_balls"] == 2
    assert match["total_runs"] == 3


def test_phase_boundaries_follow_over_number(tmp_path: Path) -> None:
    deliveries = [ball(runs_batter=1) for _ in range(6)]
    innings = [
        {
            "team": "A",
            "overs": [
                over(5, deliveries),  # over 6 -> Powerplay
                over(6, deliveries),  # over 7 -> Middle
                over(14, deliveries),  # over 15 -> Middle
                over(15, deliveries),  # over 16 -> Death
            ],
        }
    ]
    path = make_match(tmp_path, innings=innings)
    _, _, rows, _ = parse_match(path, "t20i_male", {})

    phases = [row["phase"] for row in rows]
    assert phases[0] == "Powerplay"
    assert phases[5] == "Powerplay"  # over 6
    assert phases[6] == "Middle"  # over 7
    assert phases[17] == "Middle"  # over 15
    assert phases[18] == "Death"  # over 16
    assert phases[-6:] == ["Death"] * 6
    assert set(phases) == {"Powerplay", "Middle", "Death"}


def test_dls_method_and_tie_outcomes(tmp_path: Path) -> None:
    innings = [
        {
            "team": "A",
            "overs": [over(0, [ball(runs_batter=1)])],
        }
    ]
    dls_path = make_match(
        tmp_path,
        name="dls",
        innings=innings,
        outcome={"winner": "A", "by": {"runs": 12}},
        method="D/L",
    )
    match, _, _, _ = parse_match(dls_path, "t20i_male", {})
    assert match["outcome_type"] == "win"
    assert match["decided_by"] == "runs"
    assert match["winner"] == "A"
    assert match["win_by_runs"] == 12
    assert match["method"] == "D/L"

    tie_path = make_match(tmp_path, name="tie", innings=innings, outcome={"result": "tie"})
    match, _, _, _ = parse_match(tie_path, "t20i_male", {})
    assert match["outcome_type"] == "tie"
    assert match["decided_by"] == "tie"
    assert match["winner"] is None
