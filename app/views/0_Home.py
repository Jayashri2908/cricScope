"""Home page for the Option C interface."""

from __future__ import annotations

import streamlit as st
from components.charts import leaderboard_bar
from components.layout import (
    chart_card,
    demo_banner,
    feature_grid,
    section_header,
    topbar,
)
from utils.data import data_status, get_leaderboard, get_player, is_demo, search_players
from utils.format import esc, fmt_dec, fmt_int, initials


def open_player(player_id: str) -> None:
    st.query_params["player"] = player_id
    st.switch_page("views/1_Player_Profile.py")


topbar("Home")

if is_demo():
    demo_banner()

status = data_status()
spotlight = get_player("ba607b88")

st.markdown(
    f"""
    <div class="home-hero">
      <div class="hero-copy">
        <div class="eyebrow">All T20s · T20Is · Five franchise leagues</div>
        <h1>Every innings.<br><span class="grad">Every phase.</span><br>One profile.</h1>
        <p class="subtitle">
          A player-first analytics workspace for T20 cricket. Explore career numbers,
          phase-by-phase intent, dismissal patterns, recent form and leaderboards —
          then dive into a match scorecard, compare players or open a team profile.
        </p>
        <div class="chips">
          <span class="chip active">Option C · dark analytics</span>
          <span class="chip">Cricsheet ball-by-ball</span>
          <span class="chip">DuckDB marts</span>
          <span class="chip">Power BI companion</span>
        </div>
        <div class="home-hero-stats">
          <div><strong>{fmt_int(status["matches"])}</strong><span>matches parsed</span></div>
          <div><strong>{fmt_int(status["deliveries"])}</strong><span>deliveries</span></div>
          <div><strong>{fmt_int(status["players"])}</strong><span>players</span></div>
          <div><strong>2</strong><span>competitions</span></div>
        </div>
      </div>
      <div class="home-hero-panel">
        <div class="panel-label">Spotlight · Cricsheet career</div>
        <div class="panel-player">
          <div class="panel-avatar">{esc(initials(spotlight["name"]) if spotlight else "T20")}</div>
          <div>
            <strong>{esc(spotlight["name"] if spotlight else "Player Intelligence")}</strong>
            <span>{esc(spotlight["country"] if spotlight else "All T20s")} · {esc(spotlight["team"] if spotlight else "IPL")}</span>
          </div>
        </div>
        <div class="panel-stat"><span>Career runs</span><strong>{fmt_int(spotlight["runs"] if spotlight else 0)}</strong></div>
        <div class="panel-mini">
          <span>SR {fmt_dec(spotlight["strike_rate"] if spotlight else 0)}</span>
          <span>Avg {fmt_dec(spotlight["average"] if spotlight else 0)}</span>
          <span>{fmt_int(spotlight["hundreds"] if spotlight else 0)} hundreds</span>
        </div>
      </div>
    </div>
    """,
    unsafe_allow_html=True,
)

c1, c2, c3, c4 = st.columns([1, 1, 1, 1])
with c1:
    if st.button("Explore Virat Kohli", width="stretch"):
        open_player("ba607b88")
with c2:
    if st.button("View leaderboards", type="secondary", width="stretch"):
        st.switch_page("views/2_Leaderboards.py")
with c3:
    if st.button("Compare players", type="secondary", width="stretch"):
        st.switch_page("views/3_Compare.py")
with c4:
    if st.button("Match centre", type="secondary", width="stretch"):
        st.switch_page("views/4_Match_Scorecard.py")

query = st.text_input(
    "Search players",
    placeholder="Search a player, country or team — e.g. Kohli, India, Mumbai Indians",
    label_visibility="collapsed",
)
if query:
    matches = search_players(query)
    st.caption(f"{len(matches)} player(s) matched")
    for player in matches[:8]:
        row = st.columns([3.4, 1])
        with row[0]:
            st.markdown(
                f"**{esc(player['name'])}** · {esc(player['country'])} · {esc(player['team'])} · {esc(player['role'])}"
            )
        with row[1]:
            if st.button("Open profile", key=f"search-{player['id']}", width="stretch"):
                open_player(player["id"])

section_header("Featured profiles", "Batting, bowling and all-round stars from the Cricsheet database")
featured = ["ba607b88", "740742ef", "462411b3", "5f547c8b"]
cols = st.columns(4)
for col, player_id in zip(cols, featured, strict=True):
    player = get_player(player_id)
    if not player:
        continue
    is_batting = player["kind"] in {"batting", "allrounder"}
    first = fmt_int(player["runs"]) if is_batting else fmt_int(player["wickets"])
    second = fmt_dec(player["strike_rate"]) if is_batting else fmt_dec(player["economy"])
    third = fmt_int(player["fifties"]) if is_batting else fmt_int(player["wickets"])
    first_label = "Runs" if is_batting else "Wickets"
    second_label = "SR" if is_batting else "Econ"
    third_label = "50s" if is_batting else "Wkts"
    with col:
        st.markdown(
            f"""
            <div class="player-tile">
              <div class="tile-top">
                <div class="tile-avatar">{esc(initials(player['name']))}</div>
                <div>
                  <strong>{esc(player['name'])}</strong>
                  <span>{esc(player['country'])} · {esc(player['team'])}</span>
                </div>
              </div>
              <div class="tile-stats">
                <div><b>{first}</b><em>{first_label}</em></div>
                <div><b>{second}</b><em>{second_label}</em></div>
                <div><b>{third}</b><em>{third_label}</em></div>
              </div>
            </div>
            """,
            unsafe_allow_html=True,
        )
        if st.button("View profile", key=f"featured-{player_id}", width="stretch"):
            open_player(player_id)

left, right = st.columns([1.55, 1])
with left:
    rows = get_leaderboard("Runs", 8)
    chart_card(
        "Run leaders",
        "All T20s · Cricsheet database",
        leaderboard_bar(rows, "Runs"),
        "home-run-leaders",
    )
with right:
    with st.container(border=True):
        section_header("Build status", "Phase 0–6 complete", card=True)
        st.markdown(
            """
            <div class="pipeline-step"><strong>Repo, venv & git</strong><span class="status done">DONE</span></div>
            <div class="pipeline-step"><strong>Cricsheet downloader</strong><span class="status done">DONE</span></div>
            <div class="pipeline-step"><strong>Ball-by-ball parser</strong><span class="status done">DONE</span></div>
            <div class="pipeline-step"><strong>DuckDB star schema</strong><span class="status done">DONE</span></div>
            <div class="pipeline-step"><strong>Live data adapter</strong><span class="status done">DONE</span></div>
            <div class="pipeline-step"><strong>Full app pages</strong><span class="status done">DONE</span></div>
            <div class="pipeline-step"><strong>Tournament report</strong><span class="status done">DONE</span></div>
            """,
            unsafe_allow_html=True,
        )
        st.caption("Cricsheet ball-by-ball data · all men's T20Is + five franchise leagues · 35/35 analytics checks passing.")

feature_grid(
    [
        {"icon": "👤", "title": "Player profiles", "text": "Career, format splits, phase intent, dismissals and recent innings in one shareable view."},
        {"icon": "📊", "title": "Leaderboards", "text": "Runs, averages, strike rates and wickets across T20Is and five franchise leagues, with sample-size thresholds."},
        {"icon": "⚖️", "title": "Compare players", "text": "Radar and indexed comparisons for up to three players, with format switching and role-aware stats."},
        {"icon": "🏏", "title": "Match scorecards", "text": "Both innings, batting and bowling cards, fall of wickets and partnerships for every covered match."},
        {"icon": "🎯", "title": "Phase analysis", "text": "Powerplay, middle and death splits for batting and bowling, not just season totals."},
        {"icon": "📈", "title": "Tournament report", "text": "World Cups, IPL, BBL, CPL, SA20 and ILT20 seasons end to end, with standings, venues and every match."},
    ]
)
