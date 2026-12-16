"""Regression tests for the app's DuckDB query layer (skipped without the built DB)."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

APP_DIR = Path(__file__).resolve().parents[1] / "app"
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

from utils import data as app_data  # noqa: E402

pytestmark = pytest.mark.skipif(not app_data.DB_PATH.exists(), reason="built DuckDB database not present")


def test_team_aliases_cover_renamed_franchises() -> None:
    aliases = app_data._team_aliases("royal-challengers-bengaluru")
    assert set(aliases) == {"Royal Challengers Bangalore", "Royal Challengers Bengaluru"}

    team = app_data.get_team("royal-challengers-bengaluru")
    assert team is not None
    assert team["matches"] == 286
    assert team["top_batters"][0]["player_name"] == "V Kohli"
    assert team["top_batters"][0]["runs"] == 9336
    assert len(team["recent"]) == 8


def test_team_summary_separates_ties_from_no_results() -> None:
    row = app_data._one(
        "SELECT matches, wins, losses, ties, no_results FROM v_team_summary WHERE team = 'India'"
    )
    assert row is not None
    assert row["ties"] == 1
    assert row["no_results"] == 7
    assert row["wins"] + row["losses"] + row["ties"] + row["no_results"] == row["matches"]

    totals = app_data._one("SELECT sum(ties) AS ties, sum(no_results) AS no_results FROM v_team_summary")
    assert totals == {"ties": 6, "no_results": 232}


def test_scorecard_includes_super_over_wickets_and_partnerships() -> None:
    match = app_data.get_match("1195586")
    assert match is not None
    assert match["super_over"] is True
    assert sum(1 for row in match["innings"] if row["super_over"]) == 2
    assert any(row["innings_number"] == 3 for row in match["wickets"])
    assert any(row["innings_number"] == 4 for row in match["partnerships"])


def test_dl_tie_match_exposes_tie_outcome() -> None:
    match = app_data.get_match("1322277")
    assert match is not None
    assert match["outcome_type"] == "tie"
    assert match["winner"] is None


def test_tournament_match_level_totals_include_super_over() -> None:
    tournament = app_data.get_tournament("ipl-2026")
    assert tournament is not None
    assert tournament["matches"] == len(tournament["matches_list"]) == 74
    assert sum(1 for row in tournament["matches_list"] if row["super_over"]) == 1
    assert sum(row["matches"] for row in tournament["standings"]) == tournament["matches"] * 2
    assert sum(
        row["wins"] + row["losses"] + row["ties"] + row["no_results"]
        for row in tournament["standings"]
    ) == tournament["matches"] * 2


def test_player_profile_excludes_super_overs_by_default() -> None:
    default = app_data.get_player("ba607b88")
    with_super_over = app_data.get_player("ba607b88", True)
    assert default is not None and with_super_over is not None
    assert default["runs"] == 13299
    assert with_super_over["runs"] == 13315
    assert default["runs"] < with_super_over["runs"]
