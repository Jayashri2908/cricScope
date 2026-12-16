"""Teams page for the Option C interface."""

from __future__ import annotations

import streamlit as st
from components.layout import demo_banner, kpi_grid, section_header, topbar
from utils.data import get_team, is_demo, list_teams
from utils.format import esc, fmt_dec, fmt_int


def _first(value) -> str | None:
    if isinstance(value, list):
        return value[0] if value else None
    return value


def _batting_row(row: dict) -> str:
    dismissals = int(row.get("dismissals") or 0)
    average = row["runs"] / dismissals if dismissals else row["runs"]
    strike_rate = row["runs"] * 100 / row["balls"] if row["balls"] else 0
    return (
        "<tr>"
        f'<td class="opp"><strong>{esc(row["player_name"])}</strong></td>'
        f'<td>{fmt_int(row["innings"])}</td>'
        f'<td class="strong">{fmt_int(row["runs"])}</td>'
        f'<td>{fmt_dec(average)}</td>'
        f'<td>{fmt_dec(strike_rate)}</td>'
        f'<td>{fmt_int(row["high_score"])}</td>'
        "</tr>"
    )


def _bowling_row(row: dict) -> str:
    economy = row["runs_conceded"] * 6 / row["balls"] if row["balls"] else 0
    average = row["runs_conceded"] / row["wickets"] if row["wickets"] else 0
    strike_rate = row["balls"] / row["wickets"] if row["wickets"] else 0
    return (
        "<tr>"
        f'<td class="opp"><strong>{esc(row["player_name"])}</strong></td>'
        f'<td>{fmt_int(row["innings"])}</td>'
        f'<td class="strong">{fmt_int(row["wickets"])}</td>'
        f'<td>{fmt_dec(economy, 2)}</td>'
        f'<td>{fmt_dec(average)}</td>'
        f'<td>{fmt_dec(strike_rate)}</td>'
        "</tr>"
    )


def _recent_row(row: dict, team: str) -> str:
    opponent = row["team2"] if row["team1"] == team else row["team1"]
    won = row.get("winner") == team
    lost = row.get("winner") and not won
    tied = not row.get("winner") and row.get("outcome_type") == "tie"
    klass = "w" if won else "l" if lost else "t" if tied else "nr"
    result = "W" if won else "L" if lost else "T" if tied else "NR"
    if row["team1"] == team:
        own = f"{fmt_int(row['team1_runs'])}/{fmt_int(row['team1_wickets'])}"
        other = f"{fmt_int(row['team2_runs'])}/{fmt_int(row['team2_wickets'])}"
    else:
        own = f"{fmt_int(row['team2_runs'])}/{fmt_int(row['team2_wickets'])}"
        other = f"{fmt_int(row['team1_runs'])}/{fmt_int(row['team1_wickets'])}"
    return (
        "<tr>"
        f'<td class="muted">{str(row["match_date"])[:10]}</td>'
        f'<td class="opp"><strong>{esc(opponent)}</strong></td>'
        f'<td>{esc(own)}</td>'
        f'<td class="muted">{esc(other)}</td>'
        f'<td><span class="result {klass}">{result}</span></td>'
        f'<td class="muted">{esc(row.get("competition") or "")}</td>'
        "</tr>"
    )


topbar("Teams")
if is_demo():
    demo_banner()

st.markdown(
    """
    <div class="home-hero" style="grid-template-columns:1fr;padding:24px 26px;">
      <div class="hero-copy">
        <div class="eyebrow">Teams · records and leaders</div>
        <h1 style="font-size:clamp(1.8rem,3.2vw,2.6rem);margin-bottom:8px;">The sides behind <span class="grad">the players.</span></h1>
        <p class="subtitle">Team records across all covered T20 internationals and five franchise leagues, with the leading run scorers, wicket takers and recent results for every side.</p>
      </div>
    </div>
    """,
    unsafe_allow_html=True,
)

teams = list_teams()
if not teams:
    st.info("Team data is not available in this checkout.")
    st.stop()

by_id = {row["team_id"]: row for row in teams}
team_ids = [row["team_id"] for row in teams]
requested = _first(st.query_params.get("team"))
default_index = team_ids.index(requested) if requested in team_ids else 0
team_id = st.selectbox(
    "Team",
    team_ids,
    index=default_index,
    format_func=lambda key: by_id[key]["team"],
)
team = get_team(team_id)
if not team:
    st.warning("That team could not be loaded.")
    st.stop()

st.markdown(
    f"""
    <div class="player-hero" style="grid-template-columns:1.3fr auto;">
      <div class="hero-copy">
        <div class="eyebrow">Team profile · all T20s</div>
        <h1>{esc(team["team"])}</h1>
        <p class="subtitle">Cricsheet-covered matches across men's T20Is and five franchise leagues</p>
        <div class="chips">
          <span class="chip active">{fmt_int(team["matches"])} matches</span>
          <span class="chip">{fmt_int(team["wins"])} wins</span>
          <span class="chip">{fmt_dec(team["win_percentage"])}% win rate</span>
        </div>
      </div>
      <div class="hero-stat">
        <span class="label">Win rate</span>
        <span class="value">{fmt_dec(team["win_percentage"])}%</span>
        <span class="delta">{fmt_int(team["wins"])}W · {fmt_int(team["losses"])}L · {fmt_int(team["ties"])}T · {fmt_int(team["no_results"])}NR</span>
      </div>
    </div>
    """,
    unsafe_allow_html=True,
)

kpi_grid(
    [
        {"label": "Matches", "value": fmt_int(team["matches"]), "sub": f"{fmt_int(team['ties'])} ties · {fmt_int(team['no_results'])} no results"},
        {"label": "Wins", "value": fmt_int(team["wins"]), "sub": "completed wins"},
        {"label": "Losses", "value": fmt_int(team["losses"]), "sub": "completed losses"},
        {"label": "Win rate", "value": f"{fmt_dec(team['win_percentage'])}%", "sub": "wins / matches"},
    ]
)

batters_tab, bowlers_tab, results_tab = st.tabs(["Top run scorers", "Top wicket takers", "Recent results"])
with batters_tab:
    with st.container(border=True):
        section_header("Leading run scorers", "Cricsheet-covered totals for this team", card=True)
        rows = "".join(_batting_row(row) for row in team["top_batters"])
        st.markdown(
            '<div class="table-wrap"><table class="t20-table"><thead><tr>'
            "<th>Player</th><th>Inns</th><th>Runs</th><th>Avg</th><th>SR</th><th>HS</th>"
            f'</tr></thead><tbody>{rows}</tbody></table></div>',
            unsafe_allow_html=True,
        )
with bowlers_tab:
    with st.container(border=True):
        section_header("Leading wicket takers", "Cricsheet-covered totals for this team", card=True)
        rows = "".join(_bowling_row(row) for row in team["top_bowlers"])
        st.markdown(
            '<div class="table-wrap"><table class="t20-table"><thead><tr>'
            "<th>Player</th><th>Inns</th><th>Wkts</th><th>Econ</th><th>Avg</th><th>SR</th>"
            f'</tr></thead><tbody>{rows}</tbody></table></div>',
            unsafe_allow_html=True,
        )
with results_tab:
    with st.container(border=True):
        section_header("Recent results", "Newest first", card=True)
        rows = "".join(_recent_row(row, team["team"]) for row in team["recent"])
        st.markdown(
            '<div class="table-wrap"><table class="t20-table"><thead><tr>'
            "<th>Date</th><th>Opponent</th><th>For</th><th>Against</th><th>Result</th><th>Competition</th>"
            f'</tr></thead><tbody>{rows}</tbody></table></div>',
            unsafe_allow_html=True,
        )
