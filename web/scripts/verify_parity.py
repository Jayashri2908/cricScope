"""Parity check: app.utils.data (real DB) vs web/public/data parquet snapshots.

Run from the repo root:

    .\\.venv\\Scripts\\python.exe web\\scripts\\verify_parity.py

What it does:
  1. Snapshots outputs of the real Python data layer (app.utils.data) for
     representative cases.
  2. Clears Streamlit caches and points data.py's _connection at an in-memory
     DuckDB that exposes every web/public/data/*.parquet as a view with the
     original table name (fact_delivery is attached from the real DB so the
     unmodified get_match partnership SQL still runs).
  3. Re-runs the same functions and deep-compares (NaN-aware, float tolerance
     1e-9; list order differences that are pure tie-orderings downgrade to
     warnings).
  4. Targeted checks for the three fact_delivery materializations used by the
     TypeScript layer: fact_wicket(+innings_*_after), v_match_partnerships and
     agg_match_phase — adapted SQL (exactly as written in web/lib/data.ts)
     must equal the original data.py SQL on the real DB.
  5. meta.json vs real DB counts.

Known deliberate differences (reported, not failures):
  * data_status() in web has no db_path field (web-safe).
  * The web layer maps SQL NULL floats to 0.0 where pandas would surface NaN
    (not exercised here — both sides run the same Python code).
"""

from __future__ import annotations

import json
import math
import sys
import time
from pathlib import Path

import duckdb

REPO = Path(__file__).resolve().parents[2]
WEB_DATA = REPO / "web" / "public" / "data"
DB_PATH = REPO / "data" / "processed" / "t20.duckdb"
sys.path.insert(0, str(REPO / "app"))

from utils import data as D  # noqa: E402  (streamlit warnings are harmless)

FAILURES: list[str] = []
WARNINGS: list[str] = []
CHECKS = 0


def _is_nan(value) -> bool:
    return isinstance(value, float) and math.isnan(value)


def _unbox(value):
    """Convert numpy scalars to Python natives (keeps NaN as float)."""
    if hasattr(value, "item") and not isinstance(value, (str, bytes)):
        try:
            return value.item()
        except Exception:
            return value
    return value


def _compare(a, b, path: str, errors: list[str]) -> None:
    a, b = _unbox(a), _unbox(b)
    if _is_nan(a) or _is_nan(b):
        if _is_nan(a) and _is_nan(b):
            return
        errors.append(f"{path}: NaN mismatch ({a!r} vs {b!r})")
        return
    if isinstance(a, bool) or isinstance(b, bool):
        if isinstance(a, bool) and isinstance(b, bool) and a == b:
            return
        errors.append(f"{path}: {a!r} ({type(a).__name__}) vs {b!r} ({type(b).__name__})")
        return
    if isinstance(a, (int, float)) and isinstance(b, (int, float)):
        if abs(a - b) <= 1e-9 * max(1.0, abs(a), abs(b)):
            return
        errors.append(f"{path}: {a!r} vs {b!r}")
        return
    if isinstance(a, str) or isinstance(b, str):
        if a == b:
            return
        errors.append(f"{path}: {a!r} vs {b!r}")
        return
    if isinstance(a, dict) and isinstance(b, dict):
        ka, kb = set(a), set(b)
        if ka != kb:
            errors.append(
                f"{path}: key mismatch missing={sorted(ka - kb)} extra={sorted(kb - ka)}"
            )
            return
        for key in a:
            _compare(a[key], b[key], f"{path}.{key}", errors)
        return
    if isinstance(a, list) and isinstance(b, list):
        if len(a) != len(b):
            errors.append(f"{path}: length {len(a)} vs {len(b)}")
            return
        sub: list[str] = []
        for i, (x, y) in enumerate(zip(a, b, strict=True)):
            _compare(x, y, f"{path}[{i}]", sub)
        if not sub:
            return
        # Tie-order fallback: identical multiset under canonical ordering?
        try:
            sa = sorted(a, key=lambda v: json.dumps(v, sort_keys=True, default=str))
            sb = sorted(b, key=lambda v: json.dumps(v, sort_keys=True, default=str))
            sub2: list[str] = []
            for i, (x, y) in enumerate(zip(sa, sb, strict=True)):
                _compare(x, y, f"{path}[canon {i}]", sub2)
            if not sub2:
                WARNINGS.append(
                    f"{path}: row order differs (tie-ordering only; values identical)"
                )
                return
        except Exception:
            pass
        errors.extend(sub)
        return
    if a == b:
        return
    errors.append(f"{path}: {a!r} vs {b!r}")


def check(label: str, expected, actual) -> None:
    global CHECKS
    CHECKS += 1
    errors: list[str] = []
    _compare(expected, actual, label, errors)
    if errors:
        FAILURES.append(f"{label}: " + "; ".join(errors[:5]) + (f" (+{len(errors)-5} more)" if len(errors) > 5 else ""))
    else:
        print(f"  ok  {label}")


def rows(con, sql: str, params=None) -> list[dict]:
    cursor = con.cursor()
    try:
        return cursor.execute(sql, params or []).fetchdf().to_dict("records")
    finally:
        cursor.close()


# --------------------------------------------------------------------- #
# 1. Representative cases from the real DB                               #
# --------------------------------------------------------------------- #

def pick_match_ids() -> list[str]:
    ids: list[str] = []
    for row in D._rows(
        "SELECT match_id FROM fact_match WHERE match_id IN (1142504, 1257949, 1322277)"
    ):
        ids.append(str(row["match_id"]))
    so = D._rows(
        "SELECT match_id FROM fact_match WHERE super_over = true ORDER BY match_id LIMIT 1"
    )
    if so and str(so[0]["match_id"]) not in ids:
        ids.append(str(so[0]["match_id"]))
    normal = D._rows(
        "SELECT match_id FROM fact_match WHERE super_over = false AND winner IS NOT NULL "
        "ORDER BY match_id LIMIT 1"
    )
    if normal and str(normal[0]["match_id"]) not in ids:
        ids.append(str(normal[0]["match_id"]))
    return ids


def run_cases(match_ids: list[str]) -> dict:
    out: dict = {}
    out["list_players"] = D.list_players()
    out["search"] = D.search_players("kohli")
    out["player"] = D.get_player("ba607b88", False)
    out["player_so"] = D.get_player("ba607b88", True)
    out["lb_runs"] = D.get_leaderboard("Runs")
    out["lb_wickets"] = D.get_leaderboard("Wickets")
    out["teams"] = D.list_teams()
    out["team"] = D.get_team("mumbai-indians")
    out["matches"] = D.list_matches(limit=10)
    for mid in match_ids:
        out[f"match:{mid}"] = D.get_match(mid)
    out["tournaments"] = D.list_tournaments()
    out["tournament"] = D.get_tournament("wc-2024")
    out["status"] = D.data_status()
    return out


# --------------------------------------------------------------------- #
# 2. In-memory parquet layer + patching                                  #
# --------------------------------------------------------------------- #

def build_parquet_con() -> duckdb.DuckDBPyConnection:
    con = duckdb.connect()  # in-memory
    con.execute(
        f"ATTACH '{DB_PATH.as_posix()}' AS src (READ_ONLY)"
    )
    con.execute("CREATE VIEW fact_delivery AS SELECT * FROM src.main.fact_delivery")
    files = sorted(WEB_DATA.glob("*.parquet"))
    if not files:
        raise SystemExit("no parquet files in web/public/data — run export_web_data.py first")
    for path in files:
        con.execute(
            f"CREATE VIEW {path.stem} AS SELECT * FROM read_parquet('{path.as_posix()}')"
        )
    return con


def patch_data_module(con) -> None:
    try:
        from streamlit.runtime.caching import clear_cache

        clear_cache()
    except Exception:
        D.st.cache_data.clear()
        D.st.cache_resource.clear()
    D._connection = lambda: con  # type: ignore[attr-defined]


# --------------------------------------------------------------------- #
# 3. Materialization checks (adapted SQL == original SQL)                #
# --------------------------------------------------------------------- #

PARTNERSHIP_ORIGINAL = """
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
"""

# web/lib/data.ts getMatch() partnerships query (verbatim)
PARTNERSHIP_ADAPTED = """
SELECT innings_number, wicket_no, p1_id, p1_name, p2_id, p2_name,
       runs, balls
FROM v_match_partnerships
WHERE match_id = ?
ORDER BY innings_number, wicket_no
"""

WICKETS_ORIGINAL = """
SELECT w.innings_number, w.wicket_seq, w.over_number, w.ball_in_over,
       w.player_out_id, w.player_out_name, w.wicket_kind,
       w.fielder_1_name, w.bowler_name,
       d.innings_runs_after, d.innings_wickets_after
FROM fact_wicket w
JOIN fact_delivery d ON d.delivery_id = w.delivery_id
WHERE w.match_id = ? AND w.team_wicket = true
ORDER BY w.innings_number, w.over_number, w.ball_in_over, w.delivery_id
"""

# web/lib/data.ts getMatch() wickets query (verbatim)
WICKETS_ADAPTED = """
SELECT w.innings_number, w.wicket_seq, w.over_number, w.ball_in_over,
       w.player_out_id, w.player_out_name, w.wicket_kind,
       w.fielder_1_name, w.bowler_name,
       w.innings_runs_after, w.innings_wickets_after
FROM fact_wicket w
WHERE w.match_id = ? AND w.team_wicket = true
ORDER BY w.innings_number, w.over_number, w.ball_in_over, w.delivery_id
"""

PHASES_ORIGINAL = """
SELECT d.phase,
       sum(d.runs_total) AS runs,
       count(*) FILTER (WHERE d.is_legal_ball) AS balls,
       count(*) FILTER (WHERE d.is_wicket) AS wickets,
       count(*) FILTER (WHERE d.is_boundary) AS boundaries,
       count(*) FILTER (WHERE d.is_dot_ball) AS dots
FROM fact_delivery d
JOIN fact_match fm USING (match_id)
WHERE fm.competition = ? AND fm.season = ?
  AND d.super_over = false
GROUP BY d.phase
"""

# web/lib/data.ts getTournament() phases query (verbatim, clause wc-2024)
PHASES_ADAPTED = """
SELECT phase,
       sum(runs) AS runs,
       sum(balls) AS balls,
       sum(wickets) AS wickets,
       sum(boundaries) AS boundaries,
       sum(dots) AS dots
FROM agg_match_phase fm
WHERE fm.competition = ? AND fm.season = ?
GROUP BY phase
"""

WC2024 = ("ICC Men's T20 World Cup", "2024")


def derive_phase_rows(rows_in: list[dict]) -> list[dict]:
    """Mirror the JS post-processing of getTournament() phases."""
    out = []
    for row in rows_in:
        balls = int(row["balls"] or 0)
        runs = int(row["runs"] or 0)
        boundaries = int(row["boundaries"] or 0)
        dots = int(row["dots"] or 0)
        out.append(
            {
                "phase": row["phase"],
                "runs": runs,
                "balls": balls,
                "wickets": int(row["wickets"] or 0),
                "boundaries": boundaries,
                "dots": dots,
                "run_rate": (6.0 * runs / balls) if balls else 0.0,
                "boundary_pct": (100.0 * boundaries / balls) if balls else 0.0,
                "dot_pct": (100.0 * dots / balls) if balls else 0.0,
            }
        )
    order = {"Powerplay": 0, "Middle": 1, "Death": 2}
    out.sort(key=lambda r: order.get(r["phase"], 9))
    return out


def materialization_checks(real_con, parquet_con, match_ids: list[str]) -> None:
    for mid in match_ids:
        original = rows(real_con, PARTNERSHIP_ORIGINAL, [mid])
        adapted = rows(parquet_con, PARTNERSHIP_ADAPTED, [mid])
        check(f"partnerships[{mid}]", original, adapted)

        original_w = rows(real_con, WICKETS_ORIGINAL, [mid])
        adapted_w = rows(parquet_con, WICKETS_ADAPTED, [mid])
        check(f"wickets[{mid}]", original_w, adapted_w)

    original_ph = derive_phase_rows(rows(real_con, PHASES_ORIGINAL, list(WC2024)))
    adapted_ph = derive_phase_rows(rows(parquet_con, PHASES_ADAPTED, list(WC2024)))
    check("phases[wc-2024]", original_ph, adapted_ph)

    meta = json.loads((WEB_DATA / "meta.json").read_text(encoding="utf-8"))
    counts = real_con.execute(
        """
        SELECT (SELECT count(*) FROM fact_match),
               (SELECT count(*) FROM fact_delivery),
               (SELECT count(*) FROM dim_player)
        """
    ).fetchone()
    check(
        "meta.json",
        {
            "mode": "database",
            "matches": int(counts[0]),
            "deliveries": int(counts[1]),
            "players": int(counts[2]),
            "db_exists": True,
        },
        meta,
    )


# --------------------------------------------------------------------- #

def main() -> int:
    started = time.time()
    if not DB_PATH.exists():
        print(f"ERROR: database not found: {DB_PATH}")
        return 1

    match_ids = pick_match_ids()
    print(f"Match ids under test: {', '.join(match_ids)}")

    print("Running real-DB cases...")
    real = run_cases(match_ids)

    print("Building parquet layer and patching data.py connection...")
    parquet_con = build_parquet_con()
    patch_data_module(parquet_con)

    print("Running parquet-backed cases...")
    patched = run_cases(match_ids)

    print("Comparing function outputs...")
    for key in real:
        check(key, real[key], patched.get(key))

    print("Checking materializations (adapted SQL vs original SQL)...")
    real_con = duckdb.connect(str(DB_PATH), read_only=True)
    try:
        materialization_checks(real_con, parquet_con, match_ids)
    finally:
        real_con.close()

    print()
    print(f"Checks: {CHECKS}  Failures: {len(FAILURES)}  Warnings: {len(WARNINGS)}")
    for warning in WARNINGS:
        print(f"  WARN {warning}")
    for failure in FAILURES:
        print(f"  FAIL {failure}")
    print(f"Duration: {time.time() - started:.1f}s")
    if FAILURES:
        print("RESULT: FAIL")
        return 1
    print("RESULT: PASS")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
