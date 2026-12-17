"""Data access layer for the Streamlit app.

The app reads the DuckDB analytics layer built by ``pipeline.aggregate``. If the
database is missing, it falls back to the illustrative demo players so the UI
still renders during a fresh checkout.
"""

from __future__ import annotations

import gzip
import hashlib
import os
import shutil
import urllib.request
from pathlib import Path

import duckdb
import streamlit as st

from utils import demo_fixtures
from utils.demo_players import PLAYERS
from utils.demo_players_more import PLAYERS_MORE

REPO_ROOT = Path(__file__).resolve().parents[2]
DB_PATH = REPO_ROOT / "data" / "processed" / "t20.duckdb"

FORMATS = ["All T20s", "Internationals", "IPL", "BBL", "CPL", "SA20", "ILT20"]
LEAGUE_FILTER = {
    "All T20s": None,
    "Internationals": "t20i_male",
    "IPL": "ipl",
    "BBL": "bbl",
    "CPL": "cpl",
    "SA20": "sa20",
    "ILT20": "ilt20",
}
LEAGUE_LABELS = {
    "t20i_male": "T20I",
    "ipl": "IPL",
    "bbl": "BBL",
    "cpl": "CPL",
    "sa20": "SA20",
    "ilt20": "ILT20",
}

ALL_PLAYERS = PLAYERS + PLAYERS_MORE
PLAYER_INDEX = {player["id"]: player for player in ALL_PLAYERS}

LEADERBOARD_METRICS = {
    "Runs": {"key": "runs", "label": "Runs", "mode": "batting"},
    "Average": {"key": "average", "label": "Batting average", "mode": "batting"},
    "Strike rate": {"key": "strike_rate", "label": "Strike rate", "mode": "batting"},
    "Wickets": {"key": "wickets", "label": "Wickets", "mode": "bowling"},
}

# Curated tournament presets. Competition + season is more reliable than season
# alone because a World Cup season can span two calendar years (e.g. 2025/26).
TOURNAMENTS = [
    {
        "key": "wc-2026",
        "label": "T20 World Cup 2026",
        "short": "WC 2026",
        "competition": "ICC Men's T20 World Cup",
        "season": "2025/26",
        "kind": "International",
    },
    {
        "key": "wc-2024",
        "label": "T20 World Cup 2024",
        "short": "WC 2024",
        "competition": "ICC Men's T20 World Cup",
        "season": "2024",
        "kind": "International",
    },
    {
        "key": "ipl-2026",
        "label": "IPL 2026",
        "short": "IPL 2026",
        "league_id": "ipl",
        "season": "2026",
        "kind": "League",
    },
    {
        "key": "ipl-2025",
        "label": "IPL 2025",
        "short": "IPL 2025",
        "league_id": "ipl",
        "season": "2025",
        "kind": "League",
    },
    {
        "key": "ipl-2024",
        "label": "IPL 2024",
        "short": "IPL 2024",
        "league_id": "ipl",
        "season": "2024",
        "kind": "League",
    },
    {
        "key": "bbl-2026",
        "label": "BBL 2025/26",
        "short": "BBL 2026",
        "league_id": "bbl",
        "season": "2025/26",
        "kind": "League",
    },
    {
        "key": "cpl-2026",
        "label": "CPL 2026",
        "short": "CPL 2026",
        "league_id": "cpl",
        "season": "2026",
        "kind": "League",
    },
    {
        "key": "sa20-2026",
        "label": "SA20 2025/26",
        "short": "SA20 2026",
        "league_id": "sa20",
        "season": "2025/26",
        "kind": "League",
    },
    {
        "key": "ilt20-2026",
        "label": "ILT20 2025/26",
        "short": "ILT20 2026",
        "league_id": "ilt20",
        "season": "2025/26",
        "kind": "League",
    },
]
TOURNAMENT_BY_KEY = {tournament["key"]: tournament for tournament in TOURNAMENTS}

# Editorial metadata for well-known players. Cricsheet has no biography table,
# so country/role labels are curated here and inferred from career stats for
# everyone else.
PLAYER_META = {
    "ba607b88": {
        "country": "India", "team": "Royal Challengers Bengaluru", "role": "Top-order batter",
        "kind": "batting", "batting": "Right-handed", "bowling": "Right-arm medium",
        "age": 37, "born": "5 Nov 1988",
    },
    "740742ef": {
        "country": "India", "team": "Mumbai Indians", "role": "Opening batter",
        "kind": "batting", "batting": "Right-handed", "bowling": "Right-arm offbreak",
        "age": 39, "born": "30 Apr 1987",
    },
    "462411b3": {
        "country": "India", "team": "Mumbai Indians", "role": "Fast bowler",
        "kind": "bowling", "batting": "Right-handed", "bowling": "Right-arm fast",
        "age": 33, "born": "6 Dec 1993",
    },
    "5f547c8b": {
        "country": "Afghanistan", "team": "Gujarat Titans", "role": "All-rounder",
        "kind": "allrounder", "batting": "Right-handed", "bowling": "Right-arm legbreak",
        "age": 27, "born": "20 Sep 1998",
    },
    "8a75e999": {
        "country": "Pakistan", "team": "Pakistan", "role": "Top-order batter",
        "kind": "batting", "batting": "Right-handed", "bowling": "Right-arm offbreak",
        "age": 31, "born": "15 Oct 1994",
    },
    "235c2bb6": {
        "country": "South Africa", "team": "Sunrisers Hyderabad", "role": "Wicketkeeper batter",
        "kind": "batting", "batting": "Right-handed", "bowling": "Right-arm medium",
        "age": 34, "born": "30 Jul 1991",
    },
    "99b75528": {
        "country": "England", "team": "Rajasthan Royals", "role": "Wicketkeeper batter",
        "kind": "batting", "batting": "Right-handed", "bowling": "Right-arm medium",
        "age": 35, "born": "21 Sep 1990",
    },
    "dcce6f09": {
        "country": "Australia", "team": "Delhi Capitals", "role": "Opening batter",
        "kind": "batting", "batting": "Left-handed", "bowling": "Right-arm legbreak",
        "age": 39, "born": "27 Oct 1986",
    },
    "b681e71e": {
        "country": "Australia", "team": "Royal Challengers Bengaluru", "role": "All-rounder",
        "kind": "allrounder", "batting": "Right-handed", "bowling": "Right-arm offbreak",
        "age": 37, "born": "14 Oct 1988",
    },
    "bbd41817": {
        "country": "West Indies", "team": "Kolkata Knight Riders", "role": "All-rounder",
        "kind": "allrounder", "batting": "Right-handed", "bowling": "Right-arm fast",
        "age": 37, "born": "29 Apr 1988",
    },
    "9d430b40": {
        "country": "West Indies", "team": "Kolkata Knight Riders", "role": "All-rounder",
        "kind": "allrounder", "batting": "Left-handed", "bowling": "Right-arm offbreak",
        "age": 37, "born": "26 May 1988",
    },
    "45a7e761": {
        "country": "Pakistan", "team": "Pakistan", "role": "Fast bowler",
        "kind": "bowling", "batting": "Left-handed", "bowling": "Left-arm fast",
        "age": 31, "born": "6 Apr 1994",
    },
    "2f26ac1a": {
        "country": "Pakistan", "team": "Pakistan", "role": "Wicketkeeper batter",
        "kind": "batting", "batting": "Right-handed", "bowling": "Right-arm medium",
        "age": 33, "born": "1 Jun 1992",
    },
    "d027ba9f": {
        "country": "New Zealand", "team": "Sunrisers Hyderabad", "role": "Top-order batter",
        "kind": "batting", "batting": "Right-handed", "bowling": "Right-arm offbreak",
        "age": 35, "born": "8 Aug 1990",
    },
    "30a45b23": {
        "country": "Australia", "team": "Australia", "role": "Top-order batter",
        "kind": "batting", "batting": "Right-handed", "bowling": "Right-arm legbreak",
        "age": 36, "born": "2 Jun 1989",
    },
    "b4b99816": {
        "country": "India", "team": "Gujarat Titans", "role": "Opening batter",
        "kind": "batting", "batting": "Right-handed", "bowling": "Right-arm offbreak",
        "age": 26, "born": "8 Sep 1999",
    },
    "6c19c6e5": {
        "country": "India", "team": "Rajasthan Royals", "role": "Opening batter",
        "kind": "batting", "batting": "Left-handed", "bowling": "Right-arm offbreak",
        "age": 24, "born": "28 Dec 2001",
    },
    "45a43fe2": {
        "country": "India", "team": "Chennai Super Kings", "role": "Opening batter",
        "kind": "batting", "batting": "Right-handed", "bowling": "Right-arm offbreak",
        "age": 28, "born": "31 Jan 1997",
    },
    "a4cc73aa": {
        "country": "India", "team": "Rajasthan Royals", "role": "Wicketkeeper batter",
        "kind": "batting", "batting": "Right-handed", "bowling": "Right-arm medium",
        "age": 31, "born": "11 Nov 1994",
    },
    "b17e2f24": {
        "country": "India", "team": "Lucknow Super Giants", "role": "Wicketkeeper batter",
        "kind": "batting", "batting": "Right-handed", "bowling": "Right-arm medium",
        "age": 33, "born": "18 Apr 1992",
    },
    "fe93fd9d": {
        "country": "India", "team": "Chennai Super Kings", "role": "All-rounder",
        "kind": "allrounder", "batting": "Left-handed", "bowling": "Left-arm orthodox",
        "age": 37, "born": "6 Dec 1988",
    },
    "57ee1fde": {
        "country": "India", "team": "Rajasthan Royals", "role": "Legbreak bowler",
        "kind": "bowling", "batting": "Right-handed", "bowling": "Right-arm legbreak",
        "age": 35, "born": "25 Jul 1990",
    },
    "a818c1be": {
        "country": "New Zealand", "team": "Mumbai Indians", "role": "Fast bowler",
        "kind": "bowling", "batting": "Right-handed", "bowling": "Left-arm fast",
        "age": 36, "born": "22 Jul 1989",
    },
    "3fb19989": {
        "country": "Australia", "team": "Kolkata Knight Riders", "role": "Fast bowler",
        "kind": "bowling", "batting": "Left-handed", "bowling": "Left-arm fast",
        "age": 36, "born": "30 Jan 1990",
    },
    "ded9240e": {
        "country": "Australia", "team": "Sunrisers Hyderabad", "role": "Fast bowler",
        "kind": "bowling", "batting": "Right-handed", "bowling": "Right-arm fast",
        "age": 33, "born": "8 May 1993",
    },
}

PLAYER_NAMES = {
    "ba607b88": "Virat Kohli",
    "740742ef": "Rohit Sharma",
    "462411b3": "Jasprit Bumrah",
    "5f547c8b": "Rashid Khan",
    "8a75e999": "Babar Azam",
    "235c2bb6": "Heinrich Klaasen",
    "99b75528": "Jos Buttler",
    "dcce6f09": "David Warner",
    "b681e71e": "Glenn Maxwell",
    "bbd41817": "Andre Russell",
    "9d430b40": "Sunil Narine",
    "45a7e761": "Shaheen Shah Afridi",
    "2f26ac1a": "Mohammad Rizwan",
    "d027ba9f": "Kane Williamson",
    "30a45b23": "Steve Smith",
    "b4b99816": "Shubman Gill",
    "6c19c6e5": "Yashasvi Jaiswal",
    "45a43fe2": "Ruturaj Gaikwad",
    "a4cc73aa": "Sanju Samson",
    "b17e2f24": "KL Rahul",
    "fe93fd9d": "Ravindra Jadeja",
    "57ee1fde": "Yuzvendra Chahal",
    "a818c1be": "Trent Boult",
    "3fb19989": "Mitchell Starc",
    "ded9240e": "Pat Cummins",
    "4a8a2e3b": "MS Dhoni",
    "f29185a1": "Abhishek Sharma",
    "0a476045": "Shikhar Dhawan",
    "271f83cd": "Suryakumar Yadav",
    "1dc12ab9": "Suresh Raina",
    "db584dad": "Chris Gayle",
}


def is_demo() -> bool:
    return not DB_PATH.exists()


def _config_value(key: str) -> str:
    """Read a deployment setting from Streamlit secrets, then the environment."""
    try:
        value = st.secrets.get(key)
        if value:
            return str(value).strip()
    except Exception:
        pass
    return os.environ.get(key, "").strip()


@st.cache_resource(show_spinner="Loading database snapshot...")
def ensure_database() -> tuple[bool, str]:
    """Download the read-only DuckDB snapshot when DB_PATH is absent.

    Local runs already have ``data/processed/t20.duckdb`` and return immediately.
    On Streamlit Community Cloud the snapshot is fetched from ``CRICSCOPE_DB_URL``
    (optionally gzip-compressed, with ``CRICSCOPE_DB_TOKEN`` for a private repo
    asset and ``CRICSCOPE_DB_SHA256`` to verify the decompressed database).
    """
    if DB_PATH.exists():
        return True, ""
    url = _config_value("CRICSCOPE_DB_URL")
    if not url:
        return False, ""
    token = _config_value("CRICSCOPE_DB_TOKEN")
    expected = _config_value("CRICSCOPE_DB_SHA256").lower()
    temp_download = DB_PATH.parent / "t20.duckdb.download"
    temp_db = DB_PATH.parent / "t20.duckdb.tmp"
    try:
        DB_PATH.parent.mkdir(parents=True, exist_ok=True)
        request = urllib.request.Request(url, headers={"User-Agent": "cricscope-app"})
        if token:
            request.add_header("Authorization", f"Bearer {token}")
            request.add_header("Accept", "application/octet-stream")
        with urllib.request.urlopen(request, timeout=180) as response, temp_download.open("wb") as out:
            shutil.copyfileobj(response, out, length=1024 * 1024)
        with temp_download.open("rb") as raw:
            magic = raw.read(2)
        if magic == b"\x1f\x8b":
            with gzip.open(temp_download, "rb") as src, temp_db.open("wb") as dst:
                shutil.copyfileobj(src, dst, length=1024 * 1024)
            temp_download.unlink(missing_ok=True)
        else:
            os.replace(temp_download, temp_db)
        if expected:
            digest = hashlib.sha256()
            with temp_db.open("rb") as handle:
                for chunk in iter(lambda: handle.read(1024 * 1024), b""):
                    digest.update(chunk)
            if digest.hexdigest() != expected:
                raise ValueError("database snapshot checksum mismatch")
        os.replace(temp_db, DB_PATH)
        return True, ""
    except Exception as exc:
        for path in (temp_download, temp_db):
            path.unlink(missing_ok=True)
        return False, f"Could not load the database snapshot: {exc}"


@st.cache_resource(show_spinner=False)
def _connection() -> duckdb.DuckDBPyConnection:
    return duckdb.connect(str(DB_PATH), read_only=True)


def _query(sql: str, params: list | None = None):
    con = _connection()
    cursor = con.cursor()
    try:
        return cursor.execute(sql, params or []).fetchdf()
    finally:
        cursor.close()


def _rows(sql: str, params: list | None = None) -> list[dict]:
    return _query(sql, params).to_dict("records")


def _one(sql: str, params: list | None = None) -> dict | None:
    rows = _rows(sql, params)
    return rows[0] if rows else None


def _int(value) -> int:
    try:
        return int(value or 0)
    except (TypeError, ValueError):
        return 0


def _float(value) -> float:
    try:
        return float(value or 0)
    except (TypeError, ValueError):
        return 0.0


def _score_text(value) -> str:
    if value is None:
        return "—"
    score = _int(value)
    return str(score) if score else "—"


def _infer_kind(row: dict) -> str:
    wickets = _int(row.get("wickets"))
    runs = _int(row.get("runs"))
    batting_innings = _int(row.get("batting_innings"))
    bowling_innings = _int(row.get("bowling_innings"))
    if wickets >= 40 and batting_innings >= 30 and runs >= 800:
        return "allrounder"
    if bowling_innings >= 30 and wickets >= 40 and runs < 1000:
        return "bowling"
    return "batting"


def _role(row: dict, kind: str) -> str:
    if _int(row.get("stumpings")) >= 15:
        return "Wicketkeeper batter"
    if kind == "allrounder":
        return "All-rounder"
    if kind == "bowling":
        return "Bowler"
    innings = max(_int(row.get("batting_innings")), 1)
    return "Top-order batter" if _int(row.get("runs")) / innings >= 25 else "Batter"


def _summary(row: dict) -> dict:
    player_id = row["player_id"]
    meta = PLAYER_META.get(player_id, {})
    kind = meta.get("kind") or _infer_kind(row)
    country = meta.get("country") or row.get("country") or "—"
    team = meta.get("team") or row.get("team") or country
    if team == country:
        team = "International"
    return {
        "id": player_id,
        "name": PLAYER_NAMES.get(player_id) or meta.get("name") or row.get("player_name") or "Unknown player",
        "country": country,
        "country_code": meta.get("country_code", ""),
        "team": team,
        "role": meta.get("role") or _role(row, kind),
        "kind": kind,
        "batting": meta.get("batting", "—"),
        "bowling": meta.get("bowling", "—"),
        "age": meta.get("age"),
        "born": meta.get("born", ""),
        "matches": _int(row.get("matches")),
        "runs": _int(row.get("runs")),
        "wickets": _int(row.get("wickets")),
        "stumpings": _int(row.get("stumpings")),
    }


_CONTEXT_SQL = """
WITH team_counts AS (
    SELECT pm.player_id, pm.team_id, dt.team_name, pm.league_id, count(*) AS n
    FROM fact_player_match pm
    JOIN dim_team dt ON pm.team_id = dt.team_id
    GROUP BY pm.player_id, pm.team_id, dt.team_name, pm.league_id
), ranked AS (
    SELECT *,
           row_number() OVER (
               PARTITION BY player_id
               ORDER BY (league_id = 't20i_male') DESC, n DESC
           ) AS rn
    FROM team_counts
)
SELECT c.player_id, c.player_name, c.matches, c.runs, c.wickets, c.stumpings,
       c.batting_innings, c.bowling_innings,
       max(CASE WHEN r.rn = 1 THEN r.team_name END) AS team,
       max(CASE WHEN r.league_id = 't20i_male' THEN r.team_name END) AS country
FROM v_player_career c
LEFT JOIN ranked r ON r.player_id = c.player_id
GROUP BY c.player_id, c.player_name, c.matches, c.runs, c.wickets, c.stumpings,
         c.batting_innings, c.bowling_innings
"""


@st.cache_data(ttl=3600, show_spinner=False)
def list_players() -> list[dict]:
    if is_demo():
        return ALL_PLAYERS
    rows = _rows(f"{_CONTEXT_SQL} ORDER BY c.matches DESC, c.player_id ASC LIMIT 250")
    return [_summary(row) for row in rows]


def _summary_for_id(player_id: str) -> dict | None:
    rows = _rows(f"{_CONTEXT_SQL} HAVING c.player_id = ?", [player_id])
    return _summary(rows[0]) if rows else None


def _league_row(player_id: str, league_id: str, include_super_over: bool = False) -> dict | None:
    view = "v_player_career_by_league_with_super_over" if include_super_over else "v_player_career_by_league"
    return _one(
        f"SELECT * FROM {view} WHERE player_id = ? AND league_id = ?",
        [player_id, league_id],
    )


def _career_row(player_id: str, include_super_over: bool = False) -> dict | None:
    view = "v_player_career_with_super_over" if include_super_over else "v_player_career"
    return _one(f"SELECT * FROM {view} WHERE player_id = ?", [player_id])


def _league_filter(column: str, league_id: str | None) -> tuple[str, list]:
    if league_id:
        return f" AND {column} = ?", [league_id]
    return "", []


def _so_filter(column: str, include_super_over: bool) -> str:
    return "" if include_super_over else f" AND {column}.super_over = false"


def _season_batting(
    player_id: str, league_id: str | None, include_super_over: bool = False
) -> list[dict]:
    extra, params = _league_filter("b.league_id", league_id)
    rows = _rows(
        f"""
        SELECT ds.start_year AS season, sum(b.runs) AS runs
        FROM v_batting_innings b
        JOIN dim_season ds ON b.season_id = ds.season_id
        WHERE b.player_id = ?{_so_filter("b", include_super_over)}{extra}
        GROUP BY ds.start_year
        ORDER BY ds.start_year
        """,
        [player_id, *params],
    )
    return [{"season": str(_int(row["season"])), "runs": _int(row["runs"])} for row in rows]


def _season_bowling(
    player_id: str, league_id: str | None, include_super_over: bool = False
) -> list[dict]:
    extra, params = _league_filter("b.league_id", league_id)
    rows = _rows(
        f"""
        SELECT ds.start_year AS season, sum(b.wickets) AS wickets
        FROM v_bowling_innings b
        JOIN dim_season ds ON b.season_id = ds.season_id
        WHERE b.player_id = ?{_so_filter("b", include_super_over)}{extra}
        GROUP BY ds.start_year
        ORDER BY ds.start_year
        """,
        [player_id, *params],
    )
    return [{"season": str(_int(row["season"])), "wickets": _int(row["wickets"])} for row in rows]


def _phase_batting(player_id: str, league_id: str | None, include_super_over: bool = False) -> dict:
    extra, params = _league_filter("league_id", league_id)
    so = "" if include_super_over else " AND super_over = false"
    rows = _rows(
        f"""
        SELECT phase,
               sum(runs) * 100.0 / nullif(sum(balls_faced), 0) AS strike_rate
        FROM fact_phase_batting
        WHERE player_id = ?{so}
          AND phase IN ('Powerplay', 'Middle', 'Death'){extra}
        GROUP BY phase
        """,
        [player_id, *params],
    )
    values = {row["phase"]: round(_float(row["strike_rate"]), 1) for row in rows}
    return {phase: values.get(phase, 0.0) for phase in ("Powerplay", "Middle", "Death")}


def _phase_bowling(player_id: str, league_id: str | None, include_super_over: bool = False) -> dict:
    extra, params = _league_filter("league_id", league_id)
    so = "" if include_super_over else " AND super_over = false"
    rows = _rows(
        f"""
        SELECT phase,
               sum(runs_conceded) * 6.0 / nullif(sum(legal_balls), 0) AS economy
        FROM fact_phase_bowling
        WHERE player_id = ?{so}
          AND phase IN ('Powerplay', 'Middle', 'Death'){extra}
        GROUP BY phase
        """,
        [player_id, *params],
    )
    values = {row["phase"]: round(_float(row["economy"]), 2) for row in rows}
    return {phase: values.get(phase, 0.0) for phase in ("Powerplay", "Middle", "Death")}


DISMISSAL_LABELS = {
    "caught": "Caught",
    "bowled": "Bowled",
    "lbw": "LBW",
    "run out": "Run out",
    "caught and bowled": "C & B",
    "stumped": "Stumped",
    "hit wicket": "Hit wicket",
    "obstructing the field": "Obstructing",
    "retired out": "Retired out",
}


def _dismissals(player_id: str, league_id: str | None, include_super_over: bool = False) -> dict:
    extra, params = _league_filter("b.league_id", league_id)
    rows = _rows(
        f"""
        SELECT b.dismissal_kind, count(*) AS n
        FROM v_batting_innings b
        WHERE b.player_id = ? AND b.is_out = true AND b.dismissal_kind IS NOT NULL{_so_filter("b", include_super_over)}{extra}
        GROUP BY b.dismissal_kind
        ORDER BY n DESC
        """,
        [player_id, *params],
    )
    return {DISMISSAL_LABELS.get(row["dismissal_kind"], str(row["dismissal_kind"]).title()): _int(row["n"]) for row in rows}


def _wicket_types(player_id: str, league_id: str | None, include_super_over: bool = False) -> dict:
    extra, params = _league_filter("w.league_id", league_id)
    rows = _rows(
        f"""
        SELECT w.wicket_kind, count(*) AS n
        FROM fact_wicket w
        WHERE w.bowler_id = ? AND w.is_bowler_wicket = true{_so_filter("w", include_super_over)}{extra}
        GROUP BY w.wicket_kind
        ORDER BY n DESC
        """,
        [player_id, *params],
    )
    return {DISMISSAL_LABELS.get(row["wicket_kind"], str(row["wicket_kind"]).title()): _int(row["n"]) for row in rows}


def _recent_batting(
    player_id: str, league_id: str | None, include_super_over: bool = False
) -> list[dict]:
    extra, params = _league_filter("b.league_id", league_id)
    rows = _rows(
        f"""
        SELECT b.opponent, b.runs, b.balls_faced, b.not_out, b.strike_rate,
               CASE WHEN b.decided_by = 'tie' THEN 'T'
                    WHEN b.winner IS NULL THEN 'NR'
                    WHEN b.winner = b.team THEN 'W' ELSE 'L' END AS result,
               b.venue, strftime(b.match_date, '%d %b %Y') AS date
        FROM v_batting_innings b
        WHERE b.player_id = ?{_so_filter("b", include_super_over)}{extra}
        ORDER BY b.match_date DESC, b.match_id DESC
        LIMIT 5
        """,
        [player_id, *params],
    )
    return [
        {
            "opponent": row["opponent"],
            "runs": _int(row["runs"]),
            "balls": _int(row["balls_faced"]),
            "not_out": bool(row["not_out"]),
            "sr": round(_float(row["strike_rate"]), 1),
            "result": row["result"],
            "venue": row["venue"],
            "date": row["date"],
        }
        for row in rows
    ]


def _recent_bowling(
    player_id: str, league_id: str | None, include_super_over: bool = False
) -> list[dict]:
    extra, params = _league_filter("b.league_id", league_id)
    rows = _rows(
        f"""
        SELECT b.opponent, b.overs, b.runs_conceded, b.wickets, b.economy,
               CASE WHEN b.decided_by = 'tie' THEN 'T'
                    WHEN b.winner IS NULL THEN 'NR'
                    WHEN b.winner = b.team THEN 'W' ELSE 'L' END AS result,
               b.venue, strftime(b.match_date, '%d %b %Y') AS date
        FROM v_bowling_innings b
        WHERE b.player_id = ?{_so_filter("b", include_super_over)}{extra}
        ORDER BY b.match_date DESC, b.match_id DESC
        LIMIT 5
        """,
        [player_id, *params],
    )
    return [
        {
            "opponent": row["opponent"],
            "overs": row["overs"],
            "runs": _int(row["runs_conceded"]),
            "wickets": _int(row["wickets"]),
            "economy": round(_float(row["economy"]), 2),
            "result": row["result"],
            "venue": row["venue"],
            "date": row["date"],
        }
        for row in rows
    ]


@st.cache_data(ttl=3600, show_spinner=False)
def _format_profile(
    player_id: str, format_name: str, include_super_over: bool = False
) -> dict:
    league_id = LEAGUE_FILTER[format_name]
    if league_id is None:
        row = _career_row(player_id, include_super_over)
    else:
        row = _league_row(player_id, league_id, include_super_over)
    row = row or {}
    high_score = _score_text(row.get("high_score"))
    return {
        "id": player_id,
        "format": format_name,
        "matches": _int(row.get("matches")),
        "innings": _int(row.get("batting_innings")),
        "runs": _int(row.get("runs")),
        "average": round(_float(row.get("average")), 2),
        "strike_rate": round(_float(row.get("strike_rate")), 2),
        "fifties": _int(row.get("fifties")),
        "hundreds": _int(row.get("hundreds")),
        "high_score": high_score,
        "not_outs": _int(row.get("not_outs")),
        "balls_faced": _int(row.get("balls_faced")),
        "wickets": _int(row.get("wickets")),
        "economy": round(_float(row.get("economy")), 2),
        "bowling_average": round(_float(row.get("bowling_average")), 2),
        "bowling_sr": round(_float(row.get("bowling_strike_rate")), 2),
        "best_bowling": row.get("best_bowling") or "—",
        "catches": _int(row.get("catches")),
        "stumpings": _int(row.get("stumpings")),
        "run_outs": _int(row.get("run_outs")),
        "season_runs": _season_batting(player_id, league_id, include_super_over),
        "season_wickets": _season_bowling(player_id, league_id, include_super_over),
        "phase_sr": _phase_batting(player_id, league_id, include_super_over),
        "phase_econ": _phase_bowling(player_id, league_id, include_super_over),
        "dismissals": _dismissals(player_id, league_id, include_super_over),
        "wicket_types": _wicket_types(player_id, league_id, include_super_over),
        "recent": _recent_batting(player_id, league_id, include_super_over),
        "recent_bowling": _recent_bowling(player_id, league_id, include_super_over),
    }


@st.cache_data(ttl=3600, show_spinner=False)
def get_player(player_id: str | None, include_super_over: bool = False) -> dict | None:
    if not player_id:
        return None
    if is_demo():
        return PLAYER_INDEX.get(player_id)
    summary = _summary_for_id(player_id)
    if not summary:
        return None
    splits = {
        format_name: _format_profile(player_id, format_name, include_super_over)
        for format_name in FORMATS
    }
    base = splits["All T20s"]
    return {**summary, **base, "format_splits": splits}


def get_player_split(player: dict, format_name: str = "All T20s") -> dict:
    split = player.get("format_splits", {}).get(format_name)
    if split:
        return {**player, **split, "format": format_name}
    merged = dict(player)
    merged["format"] = format_name
    return merged


@st.cache_data(ttl=3600, show_spinner=False)
def search_players(query: str) -> list[dict]:
    q = (query or "").strip()
    if not q:
        return list_players()[:20]
    if is_demo():
        lowered = q.lower()
        return [
            player
            for player in ALL_PLAYERS
            if lowered in player["name"].lower()
            or lowered in player["country"].lower()
            or lowered in player["team"].lower()
        ]
    rows = _rows(
        """
        SELECT d.player_id, c.matches
        FROM dim_player d
        LEFT JOIN v_player_career c ON c.player_id = d.player_id
        WHERE lower(d.name) LIKE ? OR lower(d.unique_name) LIKE ?
        ORDER BY c.matches DESC NULLS LAST
        LIMIT 20
        """,
        [f"%{q.lower()}%", f"%{q.lower()}%"],
    )
    results = []
    seen = set()
    for row in rows:
        if row["player_id"] not in seen:
            seen.add(row["player_id"])
            results.append(row["player_id"])
    if not results:
        return []
    marks = ", ".join("?" for _ in results)
    summaries = {
        row["player_id"]: _summary(row)
        for row in _rows(f"{_CONTEXT_SQL} HAVING c.player_id IN ({marks})", results)
    }
    return [summaries[player_id] for player_id in results if player_id in summaries]


@st.cache_data(ttl=3600, show_spinner=False)
def get_leaderboard(metric: str = "Runs", limit: int = 10) -> list[dict]:
    spec = LEADERBOARD_METRICS.get(metric, LEADERBOARD_METRICS["Runs"])
    if is_demo():
        rows = []
        for player in ALL_PLAYERS:
            value = player.get(spec["key"])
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

    if metric == "Wickets":
        rows = _rows(
            """
            SELECT player_id, player_name, wickets AS value
            FROM v_player_career
            WHERE bowling_innings >= 10
            ORDER BY wickets DESC, economy ASC
            LIMIT ?
            """,
            [limit],
        )
    else:
        order = {"Runs": "runs", "Average": "average", "Strike rate": "strike_rate"}[metric]
        threshold = "batting_innings >= 30"
        if metric == "Strike rate":
            threshold += " AND runs >= 500"
        rows = _rows(
            f"""
            SELECT player_id, player_name, {order} AS value
            FROM v_player_career
            WHERE {threshold} AND {order} IS NOT NULL
            ORDER BY {order} DESC
            LIMIT ?
            """,
            [limit],
        )

    index = {player["id"]: player for player in list_players()}
    results = []
    for row in rows:
        summary = index.get(row["player_id"]) or _summary_for_id(row["player_id"])
        if not summary:
            continue
        results.append({**summary, "value": round(_float(row["value"]), 2)})
    return results


@st.cache_data(ttl=3600, show_spinner=False)
def list_teams() -> list[dict]:
    if is_demo():
        return demo_fixtures.list_teams()
    return _rows("SELECT * FROM v_team_summary ORDER BY matches DESC, team_id ASC")


@st.cache_data(ttl=3600, show_spinner=False)
def get_team(team_id: str) -> dict | None:
    if is_demo():
        return demo_fixtures.get_team(team_id)
    summary = _one("SELECT * FROM v_team_summary WHERE team_id = ?", [team_id])
    if not summary:
        return None
    name = summary["team"]
    aliases = _team_aliases(team_id)
    if not aliases:
        aliases = [name]
    marks = ", ".join("?" for _ in aliases)
    top_batters = _rows(
        f"""
        SELECT player_id, player_name, count(*) AS innings,
               sum(runs) AS runs, sum(balls_faced) AS balls,
               sum(CASE WHEN is_out THEN 1 ELSE 0 END) AS dismissals,
               max(runs) AS high_score
        FROM v_batting_innings
        WHERE team IN ({marks}) AND super_over = false
        GROUP BY player_id, player_name
        ORDER BY runs DESC
        LIMIT 8
        """,
        aliases,
    )
    top_bowlers = _rows(
        f"""
        SELECT player_id, bowler_name AS player_name, count(*) AS innings,
               sum(wickets) AS wickets, sum(runs_conceded) AS runs_conceded,
               sum(legal_balls) AS balls
        FROM v_bowling_innings
        WHERE team IN ({marks}) AND super_over = false
        GROUP BY player_id, bowler_name
        ORDER BY wickets DESC
        LIMIT 8
        """,
        aliases,
    )
    recent = _rows(
        """
        SELECT v.match_id, v.match_date, v.competition, v.team1, v.team2, v.winner,
               v.team1_runs, v.team1_wickets, v.team1_overs,
               v.team2_runs, v.team2_wickets, v.team2_overs, v.super_over, v.outcome_type
        FROM v_match_summary v
        JOIN fact_match fm USING (match_id)
        WHERE fm.team1_id = ? OR fm.team2_id = ?
        ORDER BY v.match_date DESC, v.match_id DESC
        LIMIT 8
        """,
        [team_id, team_id],
    )
    return {**summary, "top_batters": top_batters, "top_bowlers": top_bowlers, "recent": recent}


def _team_aliases(team_id: str) -> list[str]:
    """Raw team names used for this franchise across renames (e.g. RCB-era names)."""
    rows = _rows(
        """
        SELECT DISTINCT team FROM (
            SELECT team1 AS team FROM fact_match WHERE team1_id = ?
            UNION
            SELECT team2 AS team FROM fact_match WHERE team2_id = ?
        )
        ORDER BY 1
        """,
        [team_id, team_id],
    )
    return [row["team"] for row in rows]


@st.cache_data(ttl=3600, show_spinner=False)
def list_matches(league: str | None = None, query: str = "", limit: int = 40) -> list[dict]:
    if is_demo():
        return demo_fixtures.list_matches(league, query, limit)
    where = []
    params: list = []
    if league:
        where.append("fm.league_id = ?")
        params.append(league)
    q = (query or "").strip()
    if q:
        where.append("(v.team1 ILIKE ? OR v.team2 ILIKE ? OR v.competition ILIKE ? OR v.venue ILIKE ?)")
        params.extend([f"%{q}%"] * 4)
    clause = "WHERE " + " AND ".join(where) if where else ""
    return _rows(
        f"""
        SELECT v.*, fm.league_id, fm.toss_winner, fm.toss_decision, fm.scheduled_overs
        FROM v_match_summary v
        JOIN fact_match fm USING (match_id)
        {clause}
        ORDER BY v.match_date DESC, v.match_id DESC
        LIMIT ?
        """,
        [*params, limit],
    )


@st.cache_data(ttl=3600, show_spinner=False)
def get_match(match_id: str) -> dict | None:
    if is_demo():
        return demo_fixtures.get_match(match_id)
    summary = _one(
        """
        SELECT v.*, fm.league_id, fm.toss_winner, fm.toss_decision,
               fm.scheduled_overs, fm.innings_count
        FROM v_match_summary v
        JOIN fact_match fm USING (match_id)
        WHERE v.match_id = ?
        """,
        [match_id],
    )
    if not summary:
        return None
    innings = _rows(
        "SELECT * FROM fact_innings WHERE match_id = ? ORDER BY innings_number",
        [match_id],
    )
    batting = _rows(
        "SELECT * FROM v_batting_innings WHERE match_id = ? ORDER BY innings_number, batting_position, player_name",
        [match_id],
    )
    bowling = _rows(
        "SELECT * FROM v_bowling_innings WHERE match_id = ? ORDER BY innings_number, bowler_name",
        [match_id],
    )
    wickets = _rows(
        """
        SELECT w.innings_number, w.wicket_seq, w.over_number, w.ball_in_over,
               w.player_out_id, w.player_out_name, w.wicket_kind,
               w.fielder_1_name, w.bowler_name,
               d.innings_runs_after, d.innings_wickets_after
        FROM fact_wicket w
        JOIN fact_delivery d ON d.delivery_id = w.delivery_id
        WHERE w.match_id = ? AND w.team_wicket = true
        ORDER BY w.innings_number, w.over_number, w.ball_in_over, w.delivery_id
        """,
        [match_id],
    )
    partnerships = _rows(
        """
        WITH balls AS (
            SELECT innings_number, legal_ball_number, delivery_id,
                   batter_id, batter_name, non_striker_id, non_striker_name,
                   runs_total, is_ball_faced,
                   coalesce(sum(CASE WHEN is_wicket THEN 1 ELSE 0 END) OVER (
                       PARTITION BY innings_number
                       ORDER BY legal_ball_number, delivery_id
                       ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
                   ), 0) AS wicket_before
            FROM fact_delivery
            WHERE match_id = ?
        ),
        pairs AS (
            SELECT *,
                   CASE WHEN batter_id <= non_striker_id THEN batter_id ELSE non_striker_id END AS p1_id,
                   CASE WHEN batter_id <= non_striker_id THEN non_striker_id ELSE batter_id END AS p2_id,
                   CASE WHEN batter_id <= non_striker_id THEN batter_name ELSE non_striker_name END AS p1_name,
                   CASE WHEN batter_id <= non_striker_id THEN non_striker_name ELSE batter_name END AS p2_name
            FROM balls
        )
        SELECT innings_number, wicket_before + 1 AS wicket_no,
               p1_id, any_value(p1_name) AS p1_name,
               p2_id, any_value(p2_name) AS p2_name,
               sum(runs_total) AS runs,
               sum(CASE WHEN is_ball_faced THEN 1 ELSE 0 END) AS balls
        FROM pairs
        GROUP BY innings_number, wicket_before, p1_id, p2_id
        ORDER BY innings_number, wicket_no
        """,
        [match_id],
    )
    players = _rows(
        """
        SELECT team, player_id, player_name
        FROM fact_player_match
        WHERE match_id = ?
        GROUP BY team, player_id, player_name
        ORDER BY team, player_name
        """,
        [match_id],
    )
    return {
        **summary,
        "innings": innings,
        "batting": batting,
        "bowling": bowling,
        "wickets": wickets,
        "partnerships": partnerships,
        "players": players,
    }


def _tournament_where(tournament: dict, alias: str = "fm") -> tuple[str, list]:
    """Return a SQL predicate and parameters for one curated tournament."""
    if tournament.get("competition"):
        return (
            f"{alias}.competition = ? AND {alias}.season = ?",
            [tournament["competition"], tournament["season"]],
        )
    return (
        f"{alias}.league_id = ? AND {alias}.season = ?",
        [tournament["league_id"], tournament["season"]],
    )


@st.cache_data(ttl=3600, show_spinner=False)
def list_tournaments() -> list[dict]:
    """Curated tournaments that actually have matches in this database."""
    if is_demo():
        return demo_fixtures.list_tournaments()
    available = []
    for tournament in TOURNAMENTS:
        clause, params = _tournament_where(tournament)
        row = _one(
            f"""
            SELECT count(*) AS matches, min(match_date) AS start_date, max(match_date) AS end_date
            FROM fact_match fm
            WHERE {clause}
            """,
            params,
        ) or {}
        if _int(row.get("matches")):
            available.append(
                {
                    **tournament,
                    "matches": _int(row["matches"]),
                    "start_date": row.get("start_date"),
                    "end_date": row.get("end_date"),
                }
            )
    return available


@st.cache_data(ttl=3600, show_spinner=False)
def get_tournament(key: str) -> dict | None:
    """Tournament overview: scoring, outcomes, standings, venues, phases, matches."""
    if is_demo():
        return demo_fixtures.get_tournament(key)
    tournament = TOURNAMENT_BY_KEY.get(key)
    if not tournament:
        return None
    clause, params = _tournament_where(tournament)

    summary = _one(
        f"""
        SELECT count(*) AS matches,
               min(fm.match_date) AS start_date,
               max(fm.match_date) AS end_date,
               sum(fm.total_deliveries) AS deliveries
        FROM fact_match fm
        WHERE {clause}
        """,
        params,
    ) or {}

    teams = _one(
        f"""
        WITH sides AS (
            SELECT team1 AS team FROM fact_match fm WHERE {clause}
            UNION
            SELECT team2 AS team FROM fact_match fm WHERE {clause}
        )
        SELECT count(*) AS teams FROM sides
        """,
        [*params, *params],
    ) or {}

    scoring = _one(
        f"""
        SELECT sum(i.runs) AS runs,
               sum(i.wickets) AS wickets,
               avg(CASE WHEN i.innings_number = 1 THEN i.runs END) AS avg_first,
               avg(i.runs) AS avg_innings,
               max(i.runs) AS high_total,
               count(*) FILTER (WHERE i.runs >= 180) AS scores_180,
               count(*) AS innings
        FROM fact_innings i
        JOIN fact_match fm USING (match_id)
        WHERE {clause} AND i.super_over = false
        """,
        params,
    ) or {}

    high = _one(
        f"""
        SELECT i.batting_team, i.runs, i.wickets, fm.match_date, fm.team1, fm.team2
        FROM fact_innings i
        JOIN fact_match fm USING (match_id)
        WHERE {clause} AND i.super_over = false
        ORDER BY i.runs DESC, i.wickets ASC
        LIMIT 1
        """,
        params,
    )

    outcome = _one(
        f"""
        WITH second AS (
            SELECT match_id, batting_team
            FROM fact_innings
            WHERE innings_number = 2 AND super_over = false
        )
        SELECT count(*) FILTER (WHERE fm.winner IS NOT NULL) AS decided,
               count(*) FILTER (WHERE fm.winner = s.batting_team) AS chase_wins,
               count(*) FILTER (WHERE fm.winner = fm.toss_winner) AS toss_wins
        FROM fact_match fm
        LEFT JOIN second s USING (match_id)
        WHERE {clause}
        """,
        params,
    ) or {}

    standings = _rows(
        f"""
        WITH sides AS (
            SELECT team1 AS team, winner, outcome_type
            FROM fact_match fm
            WHERE {clause}
            UNION ALL
            SELECT team2 AS team, winner, outcome_type
            FROM fact_match fm
            WHERE {clause}
        )
        SELECT team,
               count(*) AS matches,
               count(*) FILTER (WHERE winner = team) AS wins,
               count(*) FILTER (WHERE winner IS NOT NULL AND winner <> team) AS losses,
               count(*) FILTER (WHERE winner IS NULL AND outcome_type = 'tie') AS ties,
               count(*) FILTER (WHERE winner IS NULL AND coalesce(outcome_type, '') <> 'tie') AS no_results
        FROM sides
        GROUP BY team
        ORDER BY wins DESC, team
        """,
        [*params, *params],
    )
    for row in standings:
        decided = _int(row["matches"]) - _int(row["no_results"])
        row["win_pct"] = 100.0 * _int(row["wins"]) / decided if decided else 0.0
    standings.sort(key=lambda row: (-row["win_pct"], -_int(row["wins"]), row["team"]))

    top_batters = _rows(
        f"""
        SELECT b.player_id, b.player_name,
               count(*) AS innings,
               sum(b.runs) AS runs,
               sum(b.balls_faced) AS balls,
               count(*) FILTER (WHERE b.is_out) AS outs,
               max(b.runs) AS high_score
        FROM v_batting_innings b
        JOIN fact_match fm USING (match_id)
        WHERE {clause} AND b.super_over = false
        GROUP BY b.player_id, b.player_name
        ORDER BY runs DESC, b.player_name
        LIMIT 8
        """,
        params,
    )
    for row in top_batters:
        outs = _int(row["outs"])
        balls = _int(row["balls"])
        row["average"] = _int(row["runs"]) / outs if outs else float(_int(row["runs"]))
        row["strike_rate"] = 100.0 * _int(row["runs"]) / balls if balls else 0.0

    top_bowlers = _rows(
        f"""
        SELECT b.player_id, b.bowler_name AS player_name,
               count(*) AS innings,
               sum(b.wickets) AS wickets,
               sum(b.runs_conceded) AS runs_conceded,
               sum(b.legal_balls) AS balls
        FROM v_bowling_innings b
        JOIN fact_match fm USING (match_id)
        WHERE {clause} AND b.super_over = false
        GROUP BY b.player_id, b.bowler_name
        ORDER BY wickets DESC, runs_conceded ASC
        LIMIT 8
        """,
        params,
    )
    for row in top_bowlers:
        wickets = _int(row["wickets"])
        balls = _int(row["balls"])
        runs_conceded = _int(row["runs_conceded"])
        row["economy"] = 6.0 * runs_conceded / balls if balls else 0.0
        row["average"] = runs_conceded / wickets if wickets else 0.0
        row["strike_rate"] = balls / wickets if wickets else 0.0

    venues = _rows(
        f"""
        WITH second AS (
            SELECT match_id, batting_team
            FROM fact_innings
            WHERE innings_number = 2 AND super_over = false
        ),
        results AS (
            SELECT fm.venue, fm.match_id, fm.winner, s.batting_team
            FROM fact_match fm
            LEFT JOIN second s USING (match_id)
            WHERE {clause}
              AND fm.venue IS NOT NULL AND fm.venue <> ''
        ),
        scores AS (
            SELECT fm.venue,
                   avg(CASE WHEN i.innings_number = 1 THEN i.runs END) AS avg_first,
                   avg(i.runs) AS avg_innings
            FROM fact_match fm
            JOIN fact_innings i USING (match_id)
            WHERE {clause} AND i.super_over = false
              AND fm.venue IS NOT NULL AND fm.venue <> ''
            GROUP BY fm.venue
        ),
        results_agg AS (
            SELECT venue,
                   count(*) AS matches,
                   count(*) FILTER (WHERE winner IS NOT NULL) AS decided,
                   count(*) FILTER (WHERE winner = batting_team) AS chases
            FROM results
            GROUP BY venue
        )
        SELECT r.venue, r.matches, r.decided, r.chases,
               round(100.0 * r.chases / nullif(r.decided, 0), 1) AS chase_pct,
               round(s.avg_first, 1) AS avg_first,
               round(s.avg_innings, 1) AS avg_innings
        FROM results_agg r
        JOIN scores s USING (venue)
        WHERE r.matches >= 3
        ORDER BY s.avg_first DESC, r.matches DESC
        """,
        [*params, *params],
    )

    phases = _rows(
        f"""
        SELECT d.phase,
               sum(d.runs_total) AS runs,
               count(*) FILTER (WHERE d.is_legal_ball) AS balls,
               count(*) FILTER (WHERE d.is_wicket) AS wickets,
               count(*) FILTER (WHERE d.is_boundary) AS boundaries,
               count(*) FILTER (WHERE d.is_dot_ball) AS dots
        FROM fact_delivery d
        JOIN fact_match fm USING (match_id)
        WHERE {clause} AND d.super_over = false
        GROUP BY d.phase
        """,
        params,
    )
    for row in phases:
        balls = _int(row["balls"])
        row["run_rate"] = 6.0 * _int(row["runs"]) / balls if balls else 0.0
        row["boundary_pct"] = 100.0 * _int(row["boundaries"]) / balls if balls else 0.0
        row["dot_pct"] = 100.0 * _int(row["dots"]) / balls if balls else 0.0
    phase_order = {"Powerplay": 0, "Middle": 1, "Death": 2}
    phases.sort(key=lambda row: phase_order.get(row["phase"], 9))

    matches = _rows(
        f"""
        SELECT v.match_id, v.match_date, v.team1, v.team2, v.winner,
               v.outcome_type, v.decided_by, v.win_by_runs, v.win_by_wickets,
               v.team1_runs, v.team1_wickets, v.team2_runs, v.team2_wickets,
               v.venue, v.city, v.player_of_match, v.super_over
        FROM v_match_summary v
        JOIN fact_match fm USING (match_id)
        WHERE {clause}
        ORDER BY v.match_date DESC, v.match_id DESC
        """,
        params,
    )

    decided = _int(outcome.get("decided"))
    chase_wins = _int(outcome.get("chase_wins"))
    toss_wins = _int(outcome.get("toss_wins"))
    return {
        **tournament,
        "matches": _int(summary.get("matches")),
        "teams": _int(teams.get("teams")),
        "deliveries": _int(summary.get("deliveries")),
        "runs": _int(scoring.get("runs")),
        "wickets": _int(scoring.get("wickets")),
        "innings": _int(scoring.get("innings")),
        "avg_first": _float(scoring.get("avg_first")),
        "avg_innings": _float(scoring.get("avg_innings")),
        "high_total": high or {},
        "scores_180": _int(scoring.get("scores_180")),
        "decided": decided,
        "chase_wins": chase_wins,
        "chase_pct": 100.0 * chase_wins / decided if decided else 0.0,
        "toss_wins": toss_wins,
        "toss_pct": 100.0 * toss_wins / decided if decided else 0.0,
        "start_date": summary.get("start_date"),
        "end_date": summary.get("end_date"),
        "top_batters": top_batters,
        "top_bowlers": top_bowlers,
        "standings": standings,
        "venues": venues,
        "phases": phases,
        "matches_list": matches,
    }


def data_status() -> dict:
    if is_demo():
        return {
            "mode": "demo",
            "players": len(ALL_PLAYERS),
            "matches": 0,
            "deliveries": 0,
            "db_path": str(DB_PATH),
            "db_exists": False,
        }
    row = _one(
        """
        SELECT (SELECT count(*) FROM fact_match) AS matches,
               (SELECT count(*) FROM fact_delivery) AS deliveries,
               (SELECT count(*) FROM dim_player) AS players
        """
    ) or {}
    return {
        "mode": "database",
        "players": _int(row.get("players")),
        "matches": _int(row.get("matches")),
        "deliveries": _int(row.get("deliveries")),
        "db_path": str(DB_PATH),
        "db_exists": True,
    }
