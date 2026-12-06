from __future__ import annotations

import json
from pathlib import Path

from pipeline.parse import parse_match


def _ball(
    batter: str,
    bowler: str,
    non_striker: str,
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


def _match(tmp_path: Path, *, innings: list[dict], outcome: dict, method: str | None = None) -> Path:
    people = {
        "A Batter": "p0000001",
        "B Bowler": "p0000002",
        "C Keeper": "p0000003",
        "D Runner": "p0000004",
    }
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
        "players": {"A": list(people), "B": list(people)},
        "registry": {
            "people": people,
            "venues": {"Test Ground": "v0000001"},
        },
        "season": "2024",
        "team_type": "international",
        "teams": ["A", "B"],
        "toss": {"decision": "bat", "winner": "A"},
        "venue": "Test Ground",
    }
    if method:
        info["outcome"]["method"] = method
    path = tmp_path / "test-match.json"
    path.write_text(json.dumps({"meta": {}, "info": info, "innings": innings}), encoding="utf-8")
    return path


def test_scoring_rules_and_wicket_credit(tmp_path: Path) -> None:
    first_innings = {
        "team": "A",
        "overs": [
            {
                "over": 0,
                "deliveries": [
                    _ball("A Batter", "B Bowler", "D Runner", extras={"wides": 1}),
                    _ball(
                        "A Batter",
                        "B Bowler",
                        "D Runner",
                        runs_batter=2,
                        extras={"noballs": 1},
                    ),
                    _ball("A Batter", "B Bowler", "D Runner", runs_batter=4),
                    _ball("A Batter", "B Bowler", "D Runner", extras={"byes": 1}),
                    _ball(
                        "A Batter",
                        "B Bowler",
                        "D Runner",
                        wickets=[{"kind": "bowled", "player_out": "A Batter"}],
                    ),
                    _ball("A Batter", "B Bowler", "D Runner", runs_batter=6),
                ],
            }
        ],
    }
    second_innings = {
        "team": "B",
        "target": {"overs": 20, "runs": 16},
        "overs": [
            {
                "over": 0,
                "deliveries": [
                    _ball("D Runner", "A Batter", "A Batter", runs_batter=4),
                    _ball("D Runner", "A Batter", "A Batter", runs_batter=3),
                    _ball("D Runner", "A Batter", "A Batter", runs_batter=3),
                ],
            }
        ],
    }
    path = _match(
        tmp_path,
        innings=[first_innings, second_innings],
        outcome={"winner": "A", "by": {"runs": 5}},
    )
    match, innings, deliveries, wickets = parse_match(path, "t20i_male", {})

    assert match["total_runs"] == 25
    assert match["total_wickets"] == 1
    assert match["total_legal_balls"] == 7
    assert match["total_deliveries"] == 9
    assert match["decided_by"] == "runs"
    assert match["win_by_runs"] == 5
    assert match["stage"] == "Group A"
    assert match["player_of_match_id"] == "p0000001"
    assert innings[0]["runs"] == 15
    assert innings[0]["overs"] == "0.4"
    assert innings[0]["extras"] == 3
    assert innings[0]["wides"] == 1
    assert innings[0]["noballs"] == 1
    assert innings[0]["byes"] == 1
    assert innings[1]["target_runs"] == 16

    wide = deliveries[0]
    assert wide["is_legal_ball"] is False
    assert wide["is_ball_faced"] is False
    assert wide["extras_wides"] == 1
    assert wide["runs_total"] == 1
    assert wide["bowler_runs"] == 1

    no_ball = deliveries[1]
    assert no_ball["is_legal_ball"] is False
    assert no_ball["is_ball_faced"] is True
    assert no_ball["extras_noballs"] == 1
    assert no_ball["runs_batter"] == 2
    assert no_ball["bowler_runs"] == 3

    byes = deliveries[3]
    assert byes["extras_byes"] == 1
    assert byes["runs_batter"] == 0
    assert byes["bowler_runs"] == 0

    boundary = deliveries[2]
    assert boundary["is_boundary"] is True
    assert boundary["is_four"] is True
    assert boundary["is_six"] is False

    assert deliveries[5]["is_six"] is True
    assert deliveries[5]["phase"] == "Powerplay"

    assert len(wickets) == 1
    wicket = wickets[0]
    assert wicket["wicket_kind"] == "bowled"
    assert wicket["is_bowler_wicket"] is True
    assert wicket["team_wicket"] is True
    assert wicket["fielder_count"] == 0
    assert wicket["player_out_id"] == "p0000001"


def test_super_over_is_flagged_and_excluded_from_regulation(tmp_path: Path) -> None:
    def innings(team: str, runs: int, *, super_over: bool = False, wickets: int = 0) -> dict:
        balls = []
        for index in range(6):
            balls.append(
                _ball(
                    "A Batter",
                    "B Bowler",
                    "D Runner",
                    runs_batter=1 if index < runs else 0,
                    wickets=(
                        [{"kind": "bowled", "player_out": "A Batter"}]
                        if index < wickets
                        else None
                    ),
                )
            )
        return {"team": team, "super_over": super_over, "overs": [{"over": 0, "deliveries": balls}]}

    path = _match(
        tmp_path,
        innings=[
            innings("A", 3),
            innings("B", 3),
            innings("A", 2, super_over=True),
            innings("B", 1, super_over=True),
        ],
        outcome={"result": "tie", "eliminator": "A"},
    )
    match, innings_rows, deliveries, wickets = parse_match(path, "t20i_male", {})

    assert match["super_over"] is True
    assert match["innings_count"] == 4
    assert match["winner"] == "A"
    assert match["outcome_type"] == "win"
    assert match["decided_by"] == "super_over"
    assert [row["super_over"] for row in innings_rows] == [False, False, True, True]
    assert sum(1 for row in deliveries if row["phase"] == "Super Over") == 12
    assert all(row["super_over"] for row in wickets)
    assert match["total_runs"] == 9


def test_no_result_and_awarded_matches(tmp_path: Path) -> None:
    innings = [{"team": "A", "overs": [{"over": 0, "deliveries": [_ball("A Batter", "B Bowler", "D Runner")]}]}]
    path = _match(tmp_path, innings=innings, outcome={"result": "no result"})
    match, _, _, _ = parse_match(path, "t20i_male", {})
    assert match["outcome_type"] == "no_result"
    assert match["decided_by"] == "no_result"
    assert match["winner"] is None

    path = _match(tmp_path, innings=innings, outcome={"winner": "A"}, method="Awarded")
    match, _, _, _ = parse_match(path, "t20i_male", {})
    assert match["outcome_type"] == "win"
    assert match["decided_by"] == "awarded"
