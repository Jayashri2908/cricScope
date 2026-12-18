"""Materialize Parquet snapshots + DuckDB-WASM runtime assets for the web app.

Run from the repo root:

    .\\.venv\\Scripts\\python.exe web\\scripts\\export_web_data.py

Reads ``data/processed/t20.duckdb`` read-only and writes:

  * ``web/public/data/*.parquet``  - one file per table/view the browser layer
    queries (plus precomputed replacements for the three ``fact_delivery``
    dependencies used by the web data layer).
  * ``web/public/data/meta.json``  - web-safe data status (no local paths).
  * ``web/public/duckdb/*``        - local DuckDB-WASM bundles (no CDN).

Idempotent: existing ``*.parquet`` / meta.json / wasm assets are replaced.
"""

from __future__ import annotations

import json
import shutil
import time
from pathlib import Path

import duckdb

REPO_ROOT = Path(__file__).resolve().parents[2]
DB_PATH = REPO_ROOT / "data" / "processed" / "t20.duckdb"
DATA_DIR = REPO_ROOT / "web" / "public" / "data"
DUCKDB_DIR = REPO_ROOT / "web" / "public" / "duckdb"
WASM_DIST = REPO_ROOT / "web" / "node_modules" / "@duckdb" / "duckdb-wasm" / "dist"

# Only the lean EH runtime: no COI/pthread (needs cross-origin isolation) and
# no MVP fallback (EH covers every browser we target).
WASM_ASSETS = ["duckdb-eh.wasm", "duckdb-browser-eh.worker.js"]

# Tables/views queried by the web data layer.
PLAIN_EXPORTS = [
    "fact_match",
    "fact_innings",
    "v_match_summary",
    "v_batting_innings",
    "v_bowling_innings",
    "fact_phase_batting",
    "fact_phase_bowling",
    "fact_player_match",
    "v_team_summary",
    "dim_player",
    "dim_team",
    "dim_season",
    "v_player_career",
    "v_player_career_with_super_over",
    "v_player_career_by_league",
    "v_player_career_by_league_with_super_over",
]

# Cluster the big per-match / per-player files so parquet row-group pruning
# works in the browser (DuckDB-WASM reads only the row groups it needs).
ORDER_BY = {
    "fact_match": "match_id",
    "fact_innings": "match_id, innings_number",
    "fact_player_match": "match_id",
    "v_batting_innings": "match_id, innings_number",
    "v_bowling_innings": "match_id, innings_number",
    "fact_phase_batting": "player_id",
    "fact_phase_bowling": "player_id",
    "fact_wicket": "match_id, innings_number, over_number, ball_in_over, delivery_id",
    "v_match_partnerships": "match_id, innings_number, wicket_no",
    "agg_match_phase": "match_id, phase",
    "agg_matchup": "batter_id, bowler_id, league_id, super_over",
}

# get_match() wickets query: fact_wicket joined to fact_delivery on
# delivery_id for innings_runs_after / innings_wickets_after. Materializing
# both columns into one file removes the browser's fact_delivery dependency.
FACT_WICKET_SQL = """
SELECT w.*, d.innings_runs_after, d.innings_wickets_after
FROM fact_wicket w
JOIN fact_delivery d USING (delivery_id)
"""

# get_match() partnership SQL, generalized to all matches: match_id joins the
# window partition and the GROUP BY (originally filtered per match).
PARTNERSHIPS_SQL = """
WITH balls AS (
    SELECT match_id, innings_number, legal_ball_number, delivery_id,
           batter_id, batter_name, non_striker_id, non_striker_name,
           runs_total, is_ball_faced,
           coalesce(sum(CASE WHEN is_wicket THEN 1 ELSE 0 END) OVER (
               PARTITION BY match_id, innings_number
               ORDER BY legal_ball_number, delivery_id
               ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
           ), 0) AS wicket_before
    FROM fact_delivery
),
pairs AS (
    SELECT *,
           CASE WHEN batter_id <= non_striker_id THEN batter_id ELSE non_striker_id END AS p1_id,
           CASE WHEN batter_id <= non_striker_id THEN non_striker_id ELSE batter_id END AS p2_id,
           CASE WHEN batter_id <= non_striker_id THEN batter_name ELSE non_striker_name END AS p1_name,
           CASE WHEN batter_id <= non_striker_id THEN non_striker_name ELSE batter_name END AS p2_name
    FROM balls
)
SELECT match_id, innings_number, wicket_before + 1 AS wicket_no,
       p1_id, any_value(p1_name) AS p1_name,
       p2_id, any_value(p2_name) AS p2_name,
       sum(runs_total) AS runs,
       sum(CASE WHEN is_ball_faced THEN 1 ELSE 0 END) AS balls
FROM pairs
GROUP BY match_id, innings_number, wicket_before, p1_id, p2_id
"""

# Batter-vs-bowler head-to-head aggregated from fact_delivery so the browser
# can show matchups without shipping the 1.4M-row delivery table. ``balls``
# counts balls faced (wides excluded, no-balls included), ``legal_balls``
# drives bowling overs/economy, ``runs`` counts runs off the bat and
# ``runs_conceded`` charges wides/no-balls to the bowler. ``wickets`` counts
# bowler-credited dismissals via a DISTINCT delivery set (a delivery can carry
# more than one wicket row, e.g. bowled + retired hurt).
AGG_MATCHUP_SQL = """
WITH bowler_wickets AS (
    SELECT DISTINCT delivery_id
    FROM fact_wicket
    WHERE is_bowler_wicket = true
)
SELECT d.batter_id,
       any_value(d.batter_name) AS batter_name,
       d.bowler_id,
       any_value(d.bowler_name) AS bowler_name,
       d.league_id,
       d.super_over,
       count(DISTINCT d.match_id) AS matches,
       count(*) FILTER (WHERE d.is_ball_faced) AS balls,
       count(*) FILTER (WHERE d.is_legal_ball) AS legal_balls,
       sum(d.runs_batter) AS runs,
       sum(d.bowler_runs) AS runs_conceded,
       count(w.delivery_id) AS wickets,
       count(*) FILTER (WHERE d.is_dot_ball) AS dots,
       count(*) FILTER (WHERE d.is_four) AS fours,
       count(*) FILTER (WHERE d.is_six) AS sixes
FROM fact_delivery d
LEFT JOIN bowler_wickets w ON w.delivery_id = d.delivery_id
GROUP BY d.batter_id, d.bowler_id, d.league_id, d.super_over
"""

# get_tournament() phase query pre-aggregated per match (delivery-level phase
# aggregates joined to fact_match). super_over = false matches the original
# WHERE d.super_over = false filter; fact_match columns are carried so the
# tournament competition/season/league clause can be applied browser-side.
AGG_MATCH_PHASE_SQL = """
SELECT d.match_id, fm.competition, fm.season, fm.league_id, fm.season_id,
       d.phase,
       sum(d.runs_total) AS runs,
       count(*) FILTER (WHERE d.is_legal_ball) AS balls,
       count(*) FILTER (WHERE d.is_wicket) AS wickets,
       count(*) FILTER (WHERE d.is_boundary) AS boundaries,
       count(*) FILTER (WHERE d.is_dot_ball) AS dots
FROM fact_delivery d
JOIN fact_match fm USING (match_id)
WHERE d.super_over = false
GROUP BY d.match_id, fm.competition, fm.season, fm.league_id, fm.season_id,
         d.phase
"""


def _export(con: duckdb.DuckDBPyConnection, name: str, sql: str) -> Path:
    order = ORDER_BY.get(name)
    if order:
        sql = f"SELECT * FROM ({sql}) ORDER BY {order}"
    target = DATA_DIR / f"{name}.parquet"
    if target.exists():
        target.unlink()
    con.execute(
        f"COPY ({sql}) TO '{target.as_posix()}' (FORMAT PARQUET, ROW_GROUP_SIZE 20000)"
    )
    return target


def _write_meta(con: duckdb.DuckDBPyConnection) -> Path:
    matches, deliveries, players = con.execute(
        """
        SELECT (SELECT count(*) FROM fact_match),
               (SELECT count(*) FROM fact_delivery),
               (SELECT count(*) FROM dim_player)
        """
    ).fetchone()
    meta = {
        "mode": "database",
        "players": int(players),
        "matches": int(matches),
        "deliveries": int(deliveries),
        "db_exists": True,
    }
    target = DATA_DIR / "meta.json"
    target.write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")
    return target


def _copy_wasm_assets() -> list[Path]:
    copied = []
    for asset in WASM_ASSETS:
        src = WASM_DIST / asset
        if not src.exists():
            raise FileNotFoundError(
                f"missing DuckDB-WASM asset: {src} (run `npm install` in web/)"
            )
        DUCKDB_DIR.mkdir(parents=True, exist_ok=True)
        dst = DUCKDB_DIR / asset
        if dst.exists():
            dst.unlink()
        shutil.copy2(src, dst)
        copied.append(dst)
    return copied


def main() -> int:
    started = time.time()
    if not DB_PATH.exists():
        print(f"ERROR: database not found: {DB_PATH}")
        return 1

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    # Idempotent: drop stale snapshots before regenerating.
    for stale in DATA_DIR.glob("*.parquet"):
        stale.unlink()

    con = duckdb.connect(str(DB_PATH), read_only=True)
    written: list[Path] = []
    try:
        for name in PLAIN_EXPORTS:
            written.append(_export(con, name, f"SELECT * FROM {name}"))
        written.append(_export(con, "fact_wicket", FACT_WICKET_SQL))
        written.append(_export(con, "v_match_partnerships", PARTNERSHIPS_SQL))
        written.append(_export(con, "agg_match_phase", AGG_MATCH_PHASE_SQL))
        written.append(_export(con, "agg_matchup", AGG_MATCHUP_SQL))
        written.append(_write_meta(con))
    finally:
        con.close()

    wasm_files = _copy_wasm_assets()

    print("Exported web data snapshots:")
    total = 0
    for path in written + wasm_files:
        size = path.stat().st_size
        total += size
        print(f"  {path.relative_to(REPO_ROOT).as_posix():<55} {size / 1024 / 1024:8.2f} MB")
    print(f"Total: {total / 1024 / 1024:.1f} MB across {len(written) + len(wasm_files)} files")
    print(f"Duration: {time.time() - started:.1f}s")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
