"""Tournament Report page - the Power BI companion, rebuilt from the same marts."""

from __future__ import annotations

import os
from datetime import datetime
from pathlib import Path

import streamlit as st
import streamlit.components.v1 as components
from components.charts import (
    leaderboard_bar,
    tournament_phase_bar,
    tournament_standings_bar,
    tournament_venue_bar,
)
from components.layout import chart_card, demo_banner, feature_grid, kpi_grid, section_header, topbar
from utils.data import get_tournament, is_demo, list_tournaments
from utils.format import esc, fmt_dec, fmt_int

REPO_ROOT = Path(__file__).resolve().parents[2]
LEGACY_PBIX = REPO_ROOT / "legacy" / "2024" / "Cricket World Cup.pbix"


def _first(value) -> str | None:
    if isinstance(value, list):
        return value[0] if value else None
    return value


def _short_date(value) -> str:
    text = str(value or "")[:10]
    try:
        return datetime.strptime(text, "%Y-%m-%d").strftime("%d %b %Y")
    except ValueError:
        return text


def _result_text(row: dict) -> str:
    winner = row.get("winner")
    if not winner:
        return str(row.get("outcome_type") or "No result").title()
    runs = int(row.get("win_by_runs") or 0)
    wickets = int(row.get("win_by_wickets") or 0)
    if runs:
        text = f"{winner} won by {runs} run{'s' if runs != 1 else ''}"
    elif wickets:
        text = f"{winner} won by {wickets} wicket{'s' if wickets != 1 else ''}"
    else:
        text = f"{winner} won"
    if row.get("super_over"):
        text += " (SO)"
    return text


def _scoreline(runs, wickets) -> str:
    return f"{fmt_int(runs)}/{fmt_int(wickets)}"


def _standing_row(index: int, row: dict) -> str:
    return (
        "<tr>"
        f'<td class="muted">{index}</td>'
        f'<td class="opp"><strong>{esc(row["team"])}</strong></td>'
        f'<td>{fmt_int(row["matches"])}</td>'
        f'<td class="strong">{fmt_int(row["wins"])}</td>'
        f'<td>{fmt_int(row["losses"])}</td>'
        f'<td class="muted">{fmt_int(row["ties"])}</td>'
        f'<td class="muted">{fmt_int(row["no_results"])}</td>'
        f'<td>{fmt_dec(row["win_pct"])}%</td>'
        "</tr>"
    )


def _batter_row(row: dict) -> str:
    return (
        "<tr>"
        f'<td class="opp"><strong>{esc(row["player_name"])}</strong></td>'
        f'<td>{fmt_int(row["innings"])}</td>'
        f'<td class="strong">{fmt_int(row["runs"])}</td>'
        f'<td>{fmt_dec(row["average"])}</td>'
        f'<td>{fmt_dec(row["strike_rate"])}</td>'
        f'<td>{fmt_int(row["high_score"])}</td>'
        "</tr>"
    )


def _bowler_row(row: dict) -> str:
    return (
        "<tr>"
        f'<td class="opp"><strong>{esc(row["player_name"])}</strong></td>'
        f'<td>{fmt_int(row["innings"])}</td>'
        f'<td class="strong">{fmt_int(row["wickets"])}</td>'
        f'<td>{fmt_dec(row["economy"], 2)}</td>'
        f'<td>{fmt_dec(row["average"])}</td>'
        f'<td>{fmt_dec(row["strike_rate"])}</td>'
        "</tr>"
    )


def _venue_row(row: dict) -> str:
    return (
        "<tr>"
        f'<td class="opp"><strong>{esc(row["venue"])}</strong></td>'
        f'<td>{fmt_int(row["matches"])}</td>'
        f'<td class="strong">{fmt_dec(row["avg_first"])}</td>'
        f'<td>{fmt_dec(row["avg_innings"])}</td>'
        f'<td>{fmt_dec(row["chase_pct"])}%</td>'
        "</tr>"
    )


def _match_row(row: dict) -> str:
    return (
        "<tr>"
        f'<td class="muted">{str(row["match_date"])[:10]}</td>'
        f'<td class="opp"><strong>{esc(row["team1"])}</strong> <span class="muted">vs</span> '
        f'<strong>{esc(row["team2"])}</strong></td>'
        f'<td>{_scoreline(row["team1_runs"], row["team1_wickets"])} '
        f'<span class="muted">·</span> {_scoreline(row["team2_runs"], row["team2_wickets"])}</td>'
        f'<td>{esc(_result_text(row))}</td>'
        f'<td class="muted">{esc(row.get("venue") or "")}</td>'
        "</tr>"
    )


topbar("Tournament Report")
if is_demo():
    demo_banner()

tournaments = list_tournaments()
if not tournaments:
    st.info("Tournament data is not available in this checkout.")
    st.stop()

by_key = {row["key"]: row for row in tournaments}
keys = [row["key"] for row in tournaments]
requested = _first(st.query_params.get("tournament"))
default_index = keys.index(requested) if requested in keys else 0
key = st.selectbox(
    "Tournament",
    keys,
    index=default_index,
    format_func=lambda option: f"{by_key[option]['label']} · {fmt_int(by_key[option]['matches'])} matches",
)

tournament = get_tournament(key)
if not tournament:
    st.warning("That tournament could not be loaded.")
    st.stop()

if _first(st.query_params.get("tournament")) != key:
    st.query_params["tournament"] = key

start = str(tournament.get("start_date") or "")[:10]
end = str(tournament.get("end_date") or "")[:10]
high = tournament.get("high_total") or {}
high_opponent = high.get("team2") if high.get("batting_team") == high.get("team1") else high.get("team1")

st.markdown(
    f"""
    <div class="home-hero" style="grid-template-columns:1fr;padding:24px 26px;">
      <div class="hero-copy">
        <div class="eyebrow">{esc(tournament["kind"])} · {esc(_short_date(start))} – {esc(_short_date(end))}</div>
        <h1 style="font-size:clamp(1.8rem,3.2vw,2.6rem);margin-bottom:8px;">{esc(tournament["label"])}, <span class="grad">end to end.</span></h1>
        <p class="subtitle">Scoring, outcomes, team records, venue behaviour and every covered match from the same DuckDB layer that powers the rest of the app.</p>
        <div class="chips">
          <span class="chip active">{fmt_int(tournament["matches"])} matches</span>
          <span class="chip">{fmt_int(tournament["teams"])} teams</span>
          <span class="chip">{fmt_int(tournament["runs"])} runs</span>
          <span class="chip">{fmt_int(tournament["wickets"])} wickets</span>
        </div>
      </div>
    </div>
    """,
    unsafe_allow_html=True,
)

kpi_grid(
    [
        {"label": "Matches", "value": fmt_int(tournament["matches"]), "sub": f"{fmt_int(tournament['teams'])} teams"},
        {"label": "Runs", "value": fmt_int(tournament["runs"]), "sub": "batter runs"},
        {
            "label": "Avg 1st innings",
            "value": fmt_dec(tournament["avg_first"]),
            "sub": f"{fmt_int(tournament['scores_180'])} scores of 180+",
        },
        {
            "label": "Chase win %",
            "value": f"{fmt_dec(tournament['chase_pct'])}%",
            "sub": f"{fmt_int(tournament['chase_wins'])} of {fmt_int(tournament['decided'])} decided",
        },
        {
            "label": "Toss winner win %",
            "value": f"{fmt_dec(tournament['toss_pct'])}%",
            "sub": "winner also won the toss",
        },
    ]
)

overview_tab, teams_tab, venues_tab, matches_tab, powerbi_tab = st.tabs(
    ["Overview", "Teams", "Venues", "Matches", "Power BI"]
)

with overview_tab:
    left, right = st.columns(2)
    with left:
        chart_card(
            "Leading run scorers",
            "Tournament runs · top eight",
            leaderboard_bar(
                [{"name": row["player_name"], "value": row["runs"]} for row in tournament["top_batters"]],
                "Runs",
            ),
            "tournament-batting",
        )
    with right:
        chart_card(
            "Leading wicket takers",
            "Tournament wickets · top eight",
            leaderboard_bar(
                [{"name": row["player_name"], "value": row["wickets"]} for row in tournament["top_bowlers"]],
                "Wickets",
            ),
            "tournament-bowling",
        )

    chart_card(
        "Scoring by phase",
        "Runs per over, wickets, boundary and dot-ball rates",
        tournament_phase_bar(tournament["phases"]),
        "tournament-phases",
    )

    feature_grid(
        [
            {
                "icon": "🏆",
                "title": f"Highest total · {_scoreline(high.get('runs'), high.get('wickets'))}",
                "text": f"{high.get('batting_team') or '—'} vs {high_opponent or '—'} on {str(high.get('match_date') or '')[:10]}.",
            },
            {
                "icon": "🏃",
                "title": f"Chasing wins {fmt_dec(tournament['chase_pct'])}%",
                "text": (
                    f"{fmt_int(tournament['chase_wins'])} of {fmt_int(tournament['decided'])} decided matches "
                    "were won by the side batting second."
                ),
            },
            {
                "icon": "🪙",
                "title": f"Toss winner wins {fmt_dec(tournament['toss_pct'])}%",
                "text": (
                    f"{fmt_int(tournament['toss_wins'])} toss winners converted the advantage into a win."
                ),
            },
        ]
    )

with teams_tab:
    left, right = st.columns([1, 1])
    with left:
        chart_card(
            "Win rate by team",
            "Top ten · share of decided matches won",
            tournament_standings_bar(tournament["standings"], limit=10),
            "tournament-standings",
        )
    with right:
        with st.container(border=True):
            section_header("Standings", "Cricsheet-covered matches", card=True)
            rows = "".join(_standing_row(index, row) for index, row in enumerate(tournament["standings"], start=1))
            st.markdown(
                '<div class="table-wrap"><table class="t20-table"><thead><tr>'
                "<th>#</th><th>Team</th><th>M</th><th>W</th><th>L</th><th>T</th><th>NR</th><th>Win %</th>"
                f'</tr></thead><tbody>{rows}</tbody></table></div>',
                unsafe_allow_html=True,
            )
            st.caption(
                "Win % is calculated on decided matches; ties count as decided, no results are excluded from the denominator."
            )

with venues_tab:
    chart_card(
        "Average first-innings score",
        "Venues hosting three or more covered matches",
        tournament_venue_bar(tournament["venues"], limit=10),
        "tournament-venues",
    )
    with st.container(border=True):
        section_header("Venue profile", "Scoring and chase behaviour", card=True)
        rows = "".join(_venue_row(row) for row in tournament["venues"])
        st.markdown(
            '<div class="table-wrap"><table class="t20-table"><thead><tr>'
            "<th>Venue</th><th>M</th><th>Avg 1st</th><th>Avg inns</th><th>Chase %</th>"
            f'</tr></thead><tbody>{rows}</tbody></table></div>',
            unsafe_allow_html=True,
        )

with matches_tab:
    labels = {
        row["match_id"]: f"{str(row['match_date'])[:10]} · {row['team1']} vs {row['team2']}"
        for row in tournament["matches_list"]
    }
    match_ids = list(labels)
    if match_ids:
        selected = st.selectbox("Match", match_ids, format_func=lambda option: labels[option])
        if st.button("Open full scorecard", type="primary"):
            st.session_state["pending_match"] = selected
            st.switch_page("views/4_Match_Scorecard.py")

    with st.container(border=True):
        section_header("All matches", "Newest first", card=True)
        rows = "".join(_match_row(row) for row in tournament["matches_list"])
        st.markdown(
            '<div class="table-wrap"><table class="t20-table"><thead><tr>'
            "<th>Date</th><th>Match</th><th>Score</th><th>Result</th><th>Venue</th>"
            f'</tr></thead><tbody>{rows}</tbody></table></div>',
            unsafe_allow_html=True,
        )
    st.caption("Cricsheet-covered matches only; totals can differ from official tournament figures.")

with powerbi_tab:
    embed_url = os.environ.get("PBI_EMBED_URL", "").strip()
    if embed_url:
        components.iframe(embed_url, height=900, scrolling=True)
        st.caption("Published Power BI report embedded from PBI_EMBED_URL.")
    else:
        with st.container(border=True):
            section_header("Power BI companion", "Native fallback is active", card=True)
            st.markdown(
                """
                The tournament report above is rebuilt natively in Streamlit from the same DuckDB
                star schema that feeds the Power BI marts, so the tab works without a Power BI
                tenant, licence or publish-to-web step.

                The original 2024 report is retained in `legacy/2024/` and is available to download
                below. The rebuilt model, relationships and DAX measure library are documented in
                `powerbi/`. To embed a published report instead, set the `PBI_EMBED_URL`
                environment variable and restart the app.
                """
            )
        if LEGACY_PBIX.exists():
            st.download_button(
                "Download the original 2024 PBIX",
                data=LEGACY_PBIX.read_bytes(),
                file_name="T20 World Cup 2024 - original.pbix",
                mime="application/octet-stream",
            )

    with st.container(border=True):
        section_header("Shared model", "One data layer, two frontends", card=True)
        st.markdown(
            """
            | Layer | Objects |
            |---|---|
            | Facts | `fact_match`, `fact_innings`, `fact_delivery`, `fact_batting_innings`, `fact_bowling_innings`, `fact_wicket`, `fact_player_match` |
            | Dimensions | `dim_player`, `dim_team`, `dim_venue`, `dim_date`, `dim_league`, `dim_season`, `dim_phase` |
            | Views | `v_match_summary`, `v_team_summary`, `v_player_career`, `v_leaderboard_batting`, `v_leaderboard_bowling` |
            | Marts | 28 Parquet exports in `powerbi/marts/` for the Power BI model |
            """
        )
