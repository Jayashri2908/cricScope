"""Illustrative demo data for the Streamlit design build.

These are not official career totals. They exist so the Option C interface can
be reviewed before the Cricsheet parser and DuckDB marts are ready. Every page
that reads them shows a demo-mode banner.
"""

from __future__ import annotations

SEASONS = ["2016", "2017", "2018", "2019", "2020", "2021", "2022", "2023", "2024", "2025"]


def _season(values, key="runs"):
    return [{"season": season, key: value} for season, value in zip(SEASONS, values, strict=True)]


def _split(
    *,
    matches,
    innings,
    runs,
    average,
    strike_rate,
    fifties,
    hundreds,
    high_score,
    not_outs,
    balls_faced,
    wickets=0,
    economy=0.0,
    bowling_average=0.0,
    bowling_sr=0.0,
    best_bowling="-",
):
    return {
        "matches": matches,
        "innings": innings,
        "runs": runs,
        "average": average,
        "strike_rate": strike_rate,
        "fifties": fifties,
        "hundreds": hundreds,
        "high_score": high_score,
        "not_outs": not_outs,
        "balls_faced": balls_faced,
        "wickets": wickets,
        "economy": economy,
        "bowling_average": bowling_average,
        "bowling_sr": bowling_sr,
        "best_bowling": best_bowling,
    }


def _recent(rows):
    keys = ("opponent", "runs", "balls", "not_out", "sr", "result", "venue", "date")
    return [dict(zip(keys, row, strict=True)) for row in rows]


def _recent_bowling(rows):
    keys = ("opponent", "overs", "runs", "wickets", "economy", "result", "venue", "date")
    return [dict(zip(keys, row, strict=True)) for row in rows]


PLAYERS = [
    {
        "id": "virat-kohli",
        "name": "Virat Kohli",
        "country": "India",
        "country_code": "IN",
        "role": "Top-order batter",
        "kind": "batting",
        "batting": "Right-handed",
        "bowling": "Right-arm medium",
        "team": "Royal Challengers Bengaluru",
        "age": 37,
        "born": "5 Nov 1988",
        "matches": 377,
        "innings": 362,
        "runs": 12192,
        "average": 42.3,
        "strike_rate": 133.6,
        "fifties": 92,
        "hundreds": 9,
        "high_score": "122*",
        "not_outs": 76,
        "balls_faced": 9126,
        "wickets": 4,
        "economy": 8.2,
        "bowling_average": 34.5,
        "bowling_sr": 25.2,
        "best_bowling": "2/18",
        "catches": 142,
        "stumpings": 0,
        "run_outs": 18,
        "season_runs": _season([1273, 991, 1323, 1264, 961, 1084, 1486, 1574, 1402, 1688]),
        "phase_sr": {
            "Powerplay": 128,
            "Middle": 142,
            "Death": 156,
            "vs Pace": 139,
            "vs Spin": 134,
            "Chase": 145,
        },
        "dismissals": {"Caught": 58, "Bowled": 18, "LBW": 10, "Run out": 8, "Other": 6},
        "recent": _recent(
            [
                ("Australia", 76, 59, True, 128.8, "W", "Narendra Modi Stadium", "2026-02-18"),
                ("England", 54, 41, False, 131.7, "W", "Eden Gardens", "2026-02-12"),
                ("South Africa", 29, 24, False, 120.8, "L", "Wankhede Stadium", "2026-02-06"),
                ("Afghanistan", 92, 61, True, 150.8, "W", "M. Chinnaswamy Stadium", "2026-01-30"),
                ("Pakistan", 12, 9, False, 133.3, "L", "Dubai International Stadium", "2026-01-24"),
            ]
        ),
        "format_splits": {
            "All T20s": _split(
                matches=377, innings=362, runs=12192, average=42.3, strike_rate=133.6,
                fifties=92, hundreds=9, high_score="122*", not_outs=76, balls_faced=9126,
                wickets=4, economy=8.2, bowling_average=34.5, bowling_sr=25.2, best_bowling="2/18",
            ),
            "Internationals": _split(
                matches=125, innings=118, runs=4188, average=48.7, strike_rate=137.2,
                fifties=37, hundreds=1, high_score="122*", not_outs=39, balls_faced=3052,
                wickets=4, economy=8.2, bowling_average=34.5, bowling_sr=25.2, best_bowling="2/18",
            ),
            "IPL": _split(
                matches=252, innings=244, runs=8004, average=38.8, strike_rate=131.9,
                fifties=55, hundreds=8, high_score="113", not_outs=37, balls_faced=6074,
            ),
        },
    },
    {
        "id": "rohit-sharma",
        "name": "Rohit Sharma",
        "country": "India",
        "country_code": "IN",
        "role": "Opening batter",
        "kind": "batting",
        "batting": "Right-handed",
        "bowling": "Right-arm offbreak",
        "team": "Mumbai Indians",
        "age": 39,
        "born": "30 Apr 1987",
        "matches": 423,
        "innings": 410,
        "runs": 12631,
        "average": 32.8,
        "strike_rate": 140.1,
        "fifties": 88,
        "hundreds": 8,
        "high_score": "118",
        "not_outs": 62,
        "balls_faced": 9018,
        "wickets": 1,
        "economy": 9.0,
        "bowling_average": 39.0,
        "bowling_sr": 26.0,
        "best_bowling": "1/6",
        "catches": 160,
        "stumpings": 0,
        "run_outs": 22,
        "season_runs": _season([1120, 980, 1310, 1190, 890, 1020, 1390, 1460, 1330, 1540]),
        "phase_sr": {
            "Powerplay": 142,
            "Middle": 136,
            "Death": 158,
            "vs Pace": 143,
            "vs Spin": 132,
            "Chase": 148,
        },
        "dismissals": {"Caught": 56, "Bowled": 20, "LBW": 9, "Run out": 9, "Other": 6},
        "recent": _recent(
            [
                ("Australia", 68, 42, False, 161.9, "W", "Narendra Modi Stadium", "2026-02-18"),
                ("England", 41, 28, False, 146.4, "L", "Eden Gardens", "2026-02-12"),
                ("South Africa", 85, 48, False, 177.1, "W", "Wankhede Stadium", "2026-02-06"),
                ("Afghanistan", 22, 16, False, 137.5, "W", "M. Chinnaswamy Stadium", "2026-01-30"),
                ("Pakistan", 4, 6, False, 66.7, "L", "Dubai International Stadium", "2026-01-24"),
            ]
        ),
        "format_splits": {
            "All T20s": _split(
                matches=423, innings=410, runs=12631, average=32.8, strike_rate=140.1,
                fifties=88, hundreds=8, high_score="118", not_outs=62, balls_faced=9018,
                wickets=1, economy=9.0, bowling_average=39.0, bowling_sr=26.0, best_bowling="1/6",
            ),
            "Internationals": _split(
                matches=159, innings=151, runs=4231, average=32.1, strike_rate=140.9,
                fifties=32, hundreds=5, high_score="121*", not_outs=19, balls_faced=3003,
                wickets=1, economy=9.0, bowling_average=39.0, bowling_sr=26.0, best_bowling="1/6",
            ),
            "IPL": _split(
                matches=264, innings=259, runs=8400, average=33.2, strike_rate=139.7,
                fifties=56, hundreds=3, high_score="118", not_outs=43, balls_faced=6015,
            ),
        },
    },
    {
        "id": "jasprit-bumrah",
        "name": "Jasprit Bumrah",
        "country": "India",
        "country_code": "IN",
        "role": "Fast bowler",
        "kind": "bowling",
        "batting": "Right-handed",
        "bowling": "Right-arm fast",
        "team": "Mumbai Indians",
        "age": 33,
        "born": "6 Dec 1993",
        "matches": 260,
        "innings": 255,
        "runs": 320,
        "average": 12.3,
        "strike_rate": 110.0,
        "fifties": 0,
        "hundreds": 0,
        "high_score": "34",
        "not_outs": 15,
        "balls_faced": 290,
        "wickets": 320,
        "economy": 7.1,
        "bowling_average": 21.2,
        "bowling_sr": 17.9,
        "best_bowling": "5/10",
        "catches": 60,
        "stumpings": 0,
        "run_outs": 8,
        "season_runs": _season([12, 18, 24, 30, 22, 28, 36, 42, 48, 60]),
        "season_wickets": _season([20, 24, 28, 26, 22, 30, 34, 38, 42, 56], key="wickets"),
        "phase_sr": {
            "Powerplay": 110,
            "Middle": 105,
            "Death": 118,
            "vs Pace": 108,
            "vs Spin": 112,
            "Chase": 109,
        },
        "phase_econ": {
            "Powerplay": 6.1,
            "Middle": 7.0,
            "Death": 7.8,
            "vs Pace": 6.8,
            "vs Spin": 7.9,
            "Chase": 7.2,
        },
        "dismissals": {"Caught": 40, "Bowled": 30, "LBW": 10, "Run out": 5, "Other": 15},
        "wicket_types": {"Caught": 52, "Bowled": 22, "LBW": 14, "Stumped": 6, "Other": 6},
        "recent": _recent(
            [
                ("Australia", 8, 7, False, 114.3, "W", "Narendra Modi Stadium", "2026-02-18"),
                ("England", 12, 9, False, 133.3, "W", "Eden Gardens", "2026-02-12"),
                ("South Africa", 4, 5, False, 80.0, "L", "Wankhede Stadium", "2026-02-06"),
                ("Afghanistan", 2, 3, True, 66.7, "W", "M. Chinnaswamy Stadium", "2026-01-30"),
                ("Pakistan", 6, 6, False, 100.0, "L", "Dubai International Stadium", "2026-01-24"),
            ]
        ),
        "recent_bowling": _recent_bowling(
            [
                ("Australia", 4.0, 18, 3, 4.50, "W", "Narendra Modi Stadium", "2026-02-18"),
                ("England", 4.0, 22, 2, 5.50, "W", "Eden Gardens", "2026-02-12"),
                ("South Africa", 4.0, 30, 1, 7.50, "L", "Wankhede Stadium", "2026-02-06"),
                ("Afghanistan", 4.0, 12, 4, 3.00, "W", "M. Chinnaswamy Stadium", "2026-01-30"),
                ("Pakistan", 4.0, 26, 2, 6.50, "L", "Dubai International Stadium", "2026-01-24"),
            ]
        ),
        "format_splits": {
            "All T20s": _split(
                matches=260, innings=255, runs=320, average=12.3, strike_rate=110.0,
                fifties=0, hundreds=0, high_score="34", not_outs=15, balls_faced=290,
                wickets=320, economy=7.1, bowling_average=21.2, bowling_sr=17.9, best_bowling="5/10",
            ),
            "Internationals": _split(
                matches=70, innings=68, runs=90, average=12.9, strike_rate=105.0,
                fifties=0, hundreds=0, high_score="12", not_outs=8, balls_faced=86,
                wickets=89, economy=6.3, bowling_average=19.8, bowling_sr=18.8, best_bowling="5/10",
            ),
            "IPL": _split(
                matches=190, innings=187, runs=230, average=12.1, strike_rate=112.0,
                fifties=0, hundreds=0, high_score="34", not_outs=7, balls_faced=204,
                wickets=231, economy=7.4, bowling_average=21.8, bowling_sr=17.7, best_bowling="5/10",
            ),
        },
    },
    {
        "id": "rashid-khan",
        "name": "Rashid Khan",
        "country": "Afghanistan",
        "country_code": "AF",
        "role": "All-rounder",
        "kind": "allrounder",
        "batting": "Right-handed",
        "bowling": "Right-arm legbreak",
        "team": "Gujarat Titans",
        "age": 27,
        "born": "20 Sep 1998",
        "matches": 430,
        "innings": 420,
        "runs": 2100,
        "average": 18.0,
        "strike_rate": 145.0,
        "fifties": 6,
        "hundreds": 0,
        "high_score": "79*",
        "not_outs": 120,
        "balls_faced": 1450,
        "wickets": 600,
        "economy": 6.4,
        "bowling_average": 18.5,
        "bowling_sr": 17.3,
        "best_bowling": "6/17",
        "catches": 120,
        "stumpings": 0,
        "run_outs": 20,
        "season_runs": _season([120, 140, 160, 180, 200, 220, 240, 260, 280, 300]),
        "season_wickets": _season([40, 45, 50, 55, 60, 65, 70, 75, 70, 70], key="wickets"),
        "phase_sr": {
            "Powerplay": 138,
            "Middle": 142,
            "Death": 152,
            "vs Pace": 145,
            "vs Spin": 146,
            "Chase": 143,
        },
        "phase_econ": {
            "Powerplay": 6.8,
            "Middle": 6.1,
            "Death": 7.4,
            "vs Pace": 6.5,
            "vs Spin": 6.2,
            "Chase": 6.6,
        },
        "dismissals": {"Caught": 50, "Bowled": 25, "LBW": 10, "Run out": 5, "Other": 10},
        "wicket_types": {"Caught": 45, "Bowled": 28, "LBW": 15, "Stumped": 7, "Other": 5},
        "recent": _recent(
            [
                ("Australia", 35, 20, False, 175.0, "W", "Narendra Modi Stadium", "2026-02-18"),
                ("England", 12, 8, False, 150.0, "L", "Eden Gardens", "2026-02-12"),
                ("South Africa", 45, 25, True, 180.0, "W", "Wankhede Stadium", "2026-02-06"),
                ("Afghanistan", 8, 6, False, 133.3, "L", "M. Chinnaswamy Stadium", "2026-01-30"),
                ("Pakistan", 22, 14, False, 157.1, "W", "Dubai International Stadium", "2026-01-24"),
            ]
        ),
        "recent_bowling": _recent_bowling(
            [
                ("Australia", 4.0, 20, 3, 5.00, "W", "Narendra Modi Stadium", "2026-02-18"),
                ("England", 4.0, 28, 1, 7.00, "L", "Eden Gardens", "2026-02-12"),
                ("South Africa", 4.0, 16, 4, 4.00, "W", "Wankhede Stadium", "2026-02-06"),
                ("Afghanistan", 4.0, 22, 2, 5.50, "W", "M. Chinnaswamy Stadium", "2026-01-30"),
                ("Pakistan", 4.0, 30, 1, 7.50, "L", "Dubai International Stadium", "2026-01-24"),
            ]
        ),
        "format_splits": {
            "All T20s": _split(
                matches=430, innings=420, runs=2100, average=18.0, strike_rate=145.0,
                fifties=6, hundreds=0, high_score="79*", not_outs=120, balls_faced=1450,
                wickets=600, economy=6.4, bowling_average=18.5, bowling_sr=17.3, best_bowling="6/17",
            ),
            "Internationals": _split(
                matches=90, innings=86, runs=450, average=15.0, strike_rate=140.0,
                fifties=1, hundreds=0, high_score="45", not_outs=30, balls_faced=321,
                wickets=130, economy=6.2, bowling_average=17.0, bowling_sr=16.5, best_bowling="5/3",
            ),
            "IPL": _split(
                matches=340, innings=334, runs=1650, average=19.0, strike_rate=146.0,
                fifties=5, hundreds=0, high_score="79*", not_outs=90, balls_faced=1129,
                wickets=470, economy=6.5, bowling_average=19.0, bowling_sr=17.5, best_bowling="6/17",
            ),
        },
    },
]
