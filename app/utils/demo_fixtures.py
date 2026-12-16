"""Small illustrative fixtures for demo mode (no DuckDB present).

Every number here is hand-written sample data for UI review, not a real
Cricsheet record. The pages that consume these fixtures keep the demo banner
visible so the illustrative nature is clear.
"""

from __future__ import annotations

TEAMS = [
    {
        "team_id": "demo-ind",
        "team": "India",
        "matches": 2,
        "wins": 1,
        "losses": 1,
        "ties": 0,
        "no_results": 0,
        "win_percentage": 50.0,
    },
    {
        "team_id": "demo-aus",
        "team": "Australia",
        "matches": 2,
        "wins": 1,
        "losses": 1,
        "ties": 0,
        "no_results": 0,
        "win_percentage": 50.0,
    },
]


def _innings(
    number: int,
    batting_team: str,
    bowling_team: str,
    runs: int,
    wickets: int,
    overs: str,
    *,
    super_over: bool = False,
    batters: list[tuple[str, int, int, int, int, bool, str]],
    bowlers: list[tuple[str, str, int, int, int, float, int]],
    fow: list[tuple[int, int, str, int, int]],
    partnerships: list[tuple[int, str, str, int, int]],
) -> tuple[dict, list[dict], list[dict], list[dict], list[dict]]:
    whole, *partial = overs.split(".")
    legal_balls = int(whole) * 6 + (int(partial[0]) if partial and partial[0] else 0)
    batting_rows = []
    for index, (name, batter_runs, balls, fours, sixes, not_out, dismissal) in enumerate(batters):
        batting_rows.append(
            {
                "innings_number": number,
                "player_id": f"demo-{name.lower().replace(' ', '-')}",
                "player_name": name,
                "team": batting_team,
                "runs": batter_runs,
                "balls_faced": balls,
                "fours": fours,
                "sixes": sixes,
                "not_out": not_out,
                "is_out": not not_out,
                "retired_hurt": False,
                "retired_not_out": False,
                "dismissal_kind": None if not_out else dismissal.split()[0],
                "bowler_name": "" if not_out else "Demo Bowler",
                "fielder_name": "",
                "strike_rate": round(batter_runs * 100 / balls, 2) if balls else 0.0,
                "batting_position": index + 1,
            }
        )
    bowling_rows = [
        {
            "innings_number": number,
            "bowler_name": name,
            "team": bowling_team,
            "overs": bowler_overs,
            "maidens": maidens,
            "runs_conceded": conceded,
            "wickets": bowler_wickets,
            "economy": economy,
            "dot_balls": dots,
        }
        for name, bowler_overs, maidens, conceded, bowler_wickets, economy, dots in bowlers
    ]
    wicket_rows = [
        {
            "innings_number": number,
            "innings_wickets_after": wicket_no,
            "innings_runs_after": score,
            "player_out_name": player_out,
            "over_number": over_number,
            "ball_in_over": ball_in_over,
        }
        for wicket_no, score, player_out, over_number, ball_in_over in fow
    ]
    partnership_rows = [
        {
            "innings_number": number,
            "wicket_no": wicket_no,
            "p1_name": first,
            "p2_name": second,
            "runs": runs_added,
            "balls": balls_faced,
        }
        for wicket_no, first, second, runs_added, balls_faced in partnerships
    ]
    extras = max(runs - sum(row["runs"] for row in batting_rows), 0)
    innings_row = {
        "innings_number": number,
        "batting_team": batting_team,
        "bowling_team": bowling_team,
        "runs": runs,
        "wickets": wickets,
        "overs": overs,
        "legal_balls": legal_balls,
        "fours": sum(row["fours"] for row in batting_rows),
        "sixes": sum(row["sixes"] for row in batting_rows),
        "dot_balls": max(legal_balls - sum(row["balls_faced"] for row in batting_rows), 0),
        "extras": extras,
        "byes": 1,
        "legbyes": 2,
        "wides": max(extras - 3, 0),
        "noballs": 0,
        "penalty": 0,
        "super_over": super_over,
    }
    return innings_row, batting_rows, bowling_rows, wicket_rows, partnership_rows


def _match_one() -> dict:
    i1, b1, bo1, w1, p1 = _innings(
        1,
        "India",
        "Australia",
        168,
        4,
        "20.0",
        batters=[
            ("Virat Kohli", 78, 52, 7, 2, True, ""),
            ("Rohit Sharma", 34, 24, 4, 1, False, "caught"),
            ("Suryakumar Yadav", 28, 18, 2, 2, False, "bowled"),
            ("Hardik Pandya", 18, 12, 1, 1, False, "run out"),
        ],
        bowlers=[
            ("Mitchell Starc", "4.0", 0, 32, 2, 8.0, 11),
            ("Pat Cummins", "4.0", 0, 36, 1, 9.0, 9),
            ("Adam Zampa", "4.0", 0, 28, 1, 7.0, 10),
        ],
        fow=[(1, 56, "Rohit Sharma", 6, 4), (2, 112, "Suryakumar Yadav", 13, 2), (3, 148, "Hardik Pandya", 18, 5)],
        partnerships=[(1, "Virat Kohli", "Rohit Sharma", 56, 40), (2, "Virat Kohli", "Suryakumar Yadav", 56, 38), (3, "Virat Kohli", "Hardik Pandya", 36, 24)],
    )
    i2, b2, bo2, w2, p2 = _innings(
        2,
        "Australia",
        "India",
        156,
        6,
        "20.0",
        batters=[
            ("Travis Head", 42, 30, 5, 1, False, "caught"),
            ("Mitchell Marsh", 38, 28, 3, 2, False, "lbw"),
            ("Glenn Maxwell", 31, 20, 2, 2, False, "bowled"),
            ("Tim David", 25, 18, 1, 2, False, "caught"),
        ],
        bowlers=[
            ("Jasprit Bumrah", "4.0", 1, 22, 3, 5.5, 15),
            ("Arshdeep Singh", "4.0", 0, 34, 2, 8.5, 10),
            ("Hardik Pandya", "4.0", 0, 30, 1, 7.5, 9),
        ],
        fow=[(1, 60, "Travis Head", 7, 1), (2, 104, "Mitchell Marsh", 12, 4), (3, 130, "Glenn Maxwell", 16, 3), (4, 152, "Tim David", 19, 2)],
        partnerships=[(1, "Travis Head", "Mitchell Marsh", 60, 42), (2, "Mitchell Marsh", "Glenn Maxwell", 44, 32), (3, "Glenn Maxwell", "Tim David", 26, 22), (4, "Tim David", "Pat Cummins", 22, 16)],
    )
    players = [
        {"team": "India", "player_name": "Virat Kohli", "player_id": "demo-virat-kohli"},
        {"team": "India", "player_name": "Rohit Sharma", "player_id": "demo-rohit-sharma"},
        {"team": "India", "player_name": "Suryakumar Yadav", "player_id": "demo-suryakumar-yadav"},
        {"team": "India", "player_name": "Hardik Pandya", "player_id": "demo-hardik-pandya"},
        {"team": "India", "player_name": "Jasprit Bumrah", "player_id": "demo-jasprit-bumrah"},
        {"team": "India", "player_name": "Arshdeep Singh", "player_id": "demo-arsdeep-singh"},
        {"team": "Australia", "player_name": "Travis Head", "player_id": "demo-travis-head"},
        {"team": "Australia", "player_name": "Mitchell Marsh", "player_id": "demo-mitchell-marsh"},
        {"team": "Australia", "player_name": "Glenn Maxwell", "player_id": "demo-glenn-maxwell"},
        {"team": "Australia", "player_name": "Tim David", "player_id": "demo-tim-david"},
        {"team": "Australia", "player_name": "Mitchell Starc", "player_id": "demo-mitchell-starc"},
        {"team": "Australia", "player_name": "Pat Cummins", "player_id": "demo-pat-cummins"},
        {"team": "Australia", "player_name": "Adam Zampa", "player_id": "demo-adam-zampa"},
    ]
    return {
        "match_id": "demo-reg-2026",
        "match_date": "2026-06-27",
        "competition": "ICC Men's T20 World Cup",
        "stage": "Demo Final",
        "venue": "Wankhede Stadium",
        "city": "Mumbai",
        "team1": "India",
        "team2": "Australia",
        "winner": "India",
        "outcome_type": "win",
        "win_by_runs": 12,
        "win_by_wickets": None,
        "toss_winner": "India",
        "toss_decision": "bat",
        "super_over": False,
        "league_id": "t20i_male",
        "player_of_match": "Virat Kohli",
        "team1_runs": 168,
        "team1_wickets": 4,
        "team1_overs": "20.0",
        "team2_runs": 156,
        "team2_wickets": 6,
        "team2_overs": "20.0",
        "innings": [i1, i2],
        "batting": b1 + b2,
        "bowling": bo1 + bo2,
        "wickets": w1 + w2,
        "partnerships": p1 + p2,
        "players": players,
    }


def _match_two() -> dict:
    i1, b1, bo1, w1, p1 = _innings(
        1,
        "India",
        "Australia",
        180,
        5,
        "20.0",
        batters=[
            ("Virat Kohli", 64, 44, 5, 2, False, "caught"),
            ("Rohit Sharma", 48, 30, 5, 2, False, "bowled"),
            ("Suryakumar Yadav", 41, 26, 3, 2, False, "caught"),
        ],
        bowlers=[
            ("Mitchell Starc", "4.0", 0, 38, 2, 9.5, 9),
            ("Adam Zampa", "4.0", 0, 30, 2, 7.5, 10),
        ],
        fow=[(1, 96, "Rohit Sharma", 9, 3), (2, 152, "Suryakumar Yadav", 16, 4), (3, 164, "Virat Kohli", 18, 2)],
        partnerships=[(1, "Rohit Sharma", "Virat Kohli", 96, 60), (2, "Virat Kohli", "Suryakumar Yadav", 56, 38), (3, "Virat Kohli", "Hardik Pandya", 12, 10)],
    )
    i2, b2, bo2, w2, p2 = _innings(
        2,
        "Australia",
        "India",
        180,
        6,
        "20.0",
        batters=[
            ("Travis Head", 70, 45, 7, 3, False, "caught"),
            ("Mitchell Marsh", 52, 36, 4, 2, False, "run out"),
            ("Glenn Maxwell", 33, 18, 2, 2, False, "bowled"),
        ],
        bowlers=[
            ("Jasprit Bumrah", "4.0", 0, 30, 3, 7.5, 12),
            ("Arshdeep Singh", "4.0", 0, 38, 2, 9.5, 9),
        ],
        fow=[(1, 92, "Travis Head", 8, 3), (2, 144, "Mitchell Marsh", 15, 4), (3, 172, "Glenn Maxwell", 19, 1)],
        partnerships=[(1, "Travis Head", "Mitchell Marsh", 92, 56), (2, "Mitchell Marsh", "Glenn Maxwell", 52, 34), (3, "Glenn Maxwell", "Tim David", 28, 18)],
    )
    i3, b3, bo3, w3, p3 = _innings(
        3,
        "India",
        "Australia",
        10,
        1,
        "1.0",
        super_over=True,
        batters=[
            ("Virat Kohli", 6, 3, 1, 0, True, ""),
            ("Hardik Pandya", 4, 3, 0, 0, True, ""),
        ],
        bowlers=[("Mitchell Starc", "1.0", 0, 10, 1, 10.0, 2)],
        fow=[(1, 8, "Rohit Sharma", 0, 4)],
        partnerships=[(1, "Virat Kohli", "Hardik Pandya", 8, 4)],
    )
    i4, b4, bo4, w4, p4 = _innings(
        4,
        "Australia",
        "India",
        12,
        0,
        "1.0",
        super_over=True,
        batters=[
            ("Travis Head", 8, 4, 1, 0, True, ""),
            ("Mitchell Marsh", 4, 2, 0, 0, True, ""),
        ],
        bowlers=[("Jasprit Bumrah", "1.0", 0, 12, 0, 12.0, 1)],
        fow=[],
        partnerships=[(1, "Travis Head", "Mitchell Marsh", 12, 6)],
    )
    base = _match_one()
    return {
        **base,
        "match_id": "demo-so-2026",
        "match_date": "2026-06-28",
        "stage": "Demo Super Over",
        "winner": "Australia",
        "outcome_type": "win",
        "win_by_runs": None,
        "win_by_wickets": None,
        "super_over": True,
        "team1_runs": 180,
        "team1_wickets": 5,
        "team2_runs": 180,
        "team2_wickets": 6,
        "innings": [i1, i2, i3, i4],
        "batting": b1 + b2 + b3 + b4,
        "bowling": bo1 + bo2 + bo3 + bo4,
        "wickets": w1 + w2 + w3 + w4,
        "partnerships": p1 + p2 + p3 + p4,
    }


MATCHES = [_match_two(), _match_one()]


def _match_row(match: dict) -> dict:
    return {
        key: value
        for key, value in match.items()
        if key not in {"innings", "batting", "bowling", "wickets", "partnerships", "players"}
    }


def list_matches(league: str | None = None, query: str = "", limit: int = 40) -> list[dict]:
    rows = [_match_row(match) for match in MATCHES]
    if league:
        rows = [row for row in rows if row["league_id"] == league]
    text = (query or "").strip().lower()
    if text:
        rows = [
            row
            for row in rows
            if text in row["team1"].lower()
            or text in row["team2"].lower()
            or text in row["competition"].lower()
            or text in row["venue"].lower()
        ]
    return rows[:limit]


def get_match(match_id: str) -> dict | None:
    for match in MATCHES:
        if match["match_id"] == match_id:
            return match
    return None


def list_teams() -> list[dict]:
    return [dict(team) for team in TEAMS]


def get_team(team_id: str) -> dict | None:
    summary = next((team for team in TEAMS if team["team_id"] == team_id), None)
    if not summary:
        return None
    name = summary["team"]
    top_batters = [
        {
            "player_id": "demo-virat-kohli",
            "player_name": "Virat Kohli" if name == "India" else "Travis Head",
            "innings": 2,
            "runs": 142 if name == "India" else 112,
            "balls": 96 if name == "India" else 75,
            "dismissals": 1,
            "high_score": 78 if name == "India" else 70,
            "average": 142.0 if name == "India" else 112.0,
            "strike_rate": 147.9 if name == "India" else 149.3,
        }
    ]
    top_bowlers = [
        {
            "player_id": "demo-jasprit-bumrah",
            "player_name": "Jasprit Bumrah" if name == "India" else "Mitchell Starc",
            "innings": 2,
            "wickets": 6 if name == "India" else 4,
            "runs_conceded": 52 if name == "India" else 70,
            "balls": 48,
            "economy": 6.5 if name == "India" else 8.75,
            "average": 8.67 if name == "India" else 17.5,
            "strike_rate": 8.0 if name == "India" else 12.0,
        }
    ]
    recent = []
    for match in MATCHES:
        if name not in (match["team1"], match["team2"]):
            continue
        recent.append(
            {
                "match_id": match["match_id"],
                "match_date": match["match_date"],
                "competition": match["competition"],
                "team1": match["team1"],
                "team2": match["team2"],
                "winner": match["winner"],
                "team1_runs": match["team1_runs"],
                "team1_wickets": match["team1_wickets"],
                "team1_overs": match["team1_overs"],
                "team2_runs": match["team2_runs"],
                "team2_wickets": match["team2_wickets"],
                "team2_overs": match["team2_overs"],
                "super_over": match["super_over"],
                "outcome_type": match["outcome_type"],
            }
        )
    return {**summary, "top_batters": top_batters, "top_bowlers": top_bowlers, "recent": recent}


TOURNAMENT = {
    "key": "wc-2026",
    "label": "T20 World Cup 2026",
    "short": "WC 2026",
    "competition": "ICC Men's T20 World Cup",
    "season": "2025/26",
    "kind": "International",
}


def list_tournaments() -> list[dict]:
    return [{**TOURNAMENT, "matches": 2, "start_date": "2026-06-27", "end_date": "2026-06-28"}]


def get_tournament(key: str) -> dict | None:
    if key != TOURNAMENT["key"]:
        return None
    phases = [
        {"phase": "Powerplay", "runs": 214, "balls": 240, "wickets": 5, "boundaries": 28, "dots": 88},
        {"phase": "Middle", "runs": 296, "balls": 270, "wickets": 8, "boundaries": 24, "dots": 74},
        {"phase": "Death", "runs": 174, "balls": 90, "wickets": 2, "boundaries": 14, "dots": 22},
    ]
    for row in phases:
        row["run_rate"] = round(6.0 * row["runs"] / row["balls"], 2)
        row["boundary_pct"] = round(100.0 * row["boundaries"] / row["balls"], 1)
        row["dot_pct"] = round(100.0 * row["dots"] / row["balls"], 1)
    return {
        **TOURNAMENT,
        "matches": 2,
        "teams": 2,
        "deliveries": 480,
        "runs": 684,
        "wickets": 15,
        "innings": 4,
        "avg_first": 174.0,
        "avg_innings": 171.0,
        "high_total": {"batting_team": "Australia", "runs": 180, "wickets": 6, "team1": "India", "team2": "Australia", "match_date": "2026-06-28"},
        "scores_180": 2,
        "decided": 2,
        "chase_wins": 1,
        "chase_pct": 50.0,
        "toss_wins": 1,
        "toss_pct": 50.0,
        "start_date": "2026-06-27",
        "end_date": "2026-06-28",
        "top_batters": [
            {"player_name": "Virat Kohli", "innings": 3, "runs": 142, "balls": 96, "outs": 1, "high_score": 78, "average": 142.0, "strike_rate": 147.9},
            {"player_name": "Travis Head", "innings": 3, "runs": 112, "balls": 75, "outs": 1, "high_score": 70, "average": 112.0, "strike_rate": 149.3},
        ],
        "top_bowlers": [
            {"player_name": "Jasprit Bumrah", "innings": 2, "wickets": 6, "runs_conceded": 52, "balls": 48, "economy": 6.5, "average": 8.67, "strike_rate": 8.0},
            {"player_name": "Mitchell Starc", "innings": 2, "wickets": 4, "runs_conceded": 70, "balls": 48, "economy": 8.75, "average": 17.5, "strike_rate": 12.0},
        ],
        "standings": [
            {"team": "India", "matches": 2, "wins": 1, "losses": 1, "ties": 0, "no_results": 0, "win_pct": 50.0},
            {"team": "Australia", "matches": 2, "wins": 1, "losses": 1, "ties": 0, "no_results": 0, "win_pct": 50.0},
        ],
        "venues": [
            {"venue": "Wankhede Stadium", "matches": 2, "decided": 2, "chases": 1, "chase_pct": 50.0, "avg_first": 174.0, "avg_innings": 171.0},
        ],
        "phases": phases,
        "matches_list": [_match_row(match) for match in MATCHES],
    }
