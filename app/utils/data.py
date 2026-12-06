"""Data access layer for the Streamlit app.

Phase 4 reads illustrative demo players. The public functions are the seam that
will later switch to DuckDB without changing the pages.
"""

from __future__ import annotations

from pathlib import Path

from utils.demo_players import PLAYERS
from utils.demo_players_more import PLAYERS_MORE

REPO_ROOT = Path(__file__).resolve().parents[2]
DB_PATH = REPO_ROOT / "data" / "processed" / "t20.duckdb"

FORMATS = ["All T20s", "Internationals", "IPL"]
ALL_PLAYERS = PLAYERS + PLAYERS_MORE
PLAYER_INDEX = {player["id"]: player for player in ALL_PLAYERS}

LEADERBOARD_METRICS = {
    "Runs": {"key": "runs", "label": "Runs", "mode": "batting"},
    "Average": {"key": "average", "label": "Batting average", "mode": "batting"},
    "Strike rate": {"key": "strike_rate", "label": "Strike rate", "mode": "batting"},
    "Wickets": {"key": "wickets", "label": "Wickets", "mode": "bowling"},
}


def list_players() -> list[dict]:
    return ALL_PLAYERS


def get_player(player_id: str | None) -> dict | None:
    if not player_id:
        return None
    return PLAYER_INDEX.get(player_id)


def get_player_split(player: dict, format_name: str = "All T20s") -> dict:
    split = player.get("format_splits", {}).get(format_name)
    merged = dict(player)
    if split:
        merged.update(split)
    merged["format"] = format_name
    return merged


def search_players(query: str) -> list[dict]:
    q = (query or "").strip().lower()
    if not q:
        return ALL_PLAYERS
    return [
        player
        for player in ALL_PLAYERS
        if q in player["name"].lower()
        or q in player["country"].lower()
        or q in player["team"].lower()
    ]


def get_leaderboard(metric: str = "Runs", limit: int = 10) -> list[dict]:
    spec = LEADERBOARD_METRICS.get(metric, LEADERBOARD_METRICS["Runs"])
    key = spec["key"]
    rows = []
    for player in ALL_PLAYERS:
        value = player.get(key)
        if value is None:
            continue
        if spec["mode"] == "bowling" and not player.get("wickets"):
            continue
        if spec["mode"] == "batting" and not player.get("innings"):
            continue
        rows.append(
            {
                "id": player["id"],
                "name": player["name"],
                "country": player["country"],
                "team": player["team"],
                "kind": player["kind"],
                "value": float(value),
            }
        )
    rows.sort(key=lambda row: row["value"], reverse=True)
    return rows[:limit]


def is_demo() -> bool:
    return not DB_PATH.exists()


def data_status() -> dict:
    return {
        "mode": "demo" if is_demo() else "database",
        "players": len(ALL_PLAYERS),
        "db_path": str(DB_PATH),
        "db_exists": DB_PATH.exists(),
    }
