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
from utils.data import get_leaderboard, get_player, is_demo, search_players
from utils.format import esc, fmt_dec, fmt_int, initials


def open_player(player_id: str) -> None:
    st.query_params["player"] = player_id
    st.switch_page("views/1_Player_Profile.py")


topbar("Home")

if is_demo():
    demo_banner()

st.markdown(
    """
    <div class="home-hero">
      <div class="hero-copy">
        <div class="eyebrow">All T20s · IPL · International cricket</div>
        <h1>Every innings.<br><span class="grad">Every phase.</span><br>One profile.</h1>
        <p class="subtitle">
          A player-first analytics workspace for T20 cricket. Explore career numbers,
          phase-by-phase intent, dismissal patterns, recent form and leaderboards —
          then open the tournament report for the bigger picture.
        </p>
        <div class="chips">
          <span class="chip active">Option C · dark analytics</span>
          <span class="chip">Cricsheet pipeline</span>
          <span class="chip">DuckDB marts</span>
          <span class="chip">Power BI companion</span>
        </div>
        <div class="home-hero-stats">
          <div><strong>4,000+</strong><span>matches planned</span></div>
          <div><strong>1M+</strong><span>deliveries parsed</span></div>
          <div><strong>8</strong><span>player dimensions</span></div>
          <div><strong>1</strong><span>shareable profile</span></div>
        </div>
      </div>
      <div class="home-hero-panel">
        <div class="panel-label">Spotlight · demo data</div>
        <div class="panel-player">
          <div class="panel-avatar">VK</div>
          <div>
            <strong>Virat Kohli</strong>
            <span>India · Royal Challengers Bengaluru</span>
          </div>
        </div>
        <div class="panel-stat"><span>Career runs</span><strong>12,192</strong></div>
        <div class="panel-mini">
          <span>SR 133.6</span>
          <span>Avg 42.3</span>
          <span>9 hundreds</span>
        </div>
      </div>
    </div>
    """,
    unsafe_allow_html=True,
)

c1, c2, _ = st.columns([1.1, 1, 2.2])
with c1:
    if st.button("Explore Virat Kohli", use_container_width=True):
        open_player("virat-kohli")
with c2:
    if st.button("View leaderboards", type="secondary", use_container_width=True):
        st.switch_page("views/2_Leaderboards.py")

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
            if st.button("Open profile", key=f"search-{player['id']}", use_container_width=True):
                open_player(player["id"])

section_header("Featured profiles", "Four demo players across batting, bowling and all-round roles")
featured = ["virat-kohli", "rohit-sharma", "jasprit-bumrah", "rashid-khan"]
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
        if st.button("View profile", key=f"featured-{player_id}", use_container_width=True):
            open_player(player_id)

left, right = st.columns([1.55, 1])
with left:
    rows = get_leaderboard("Runs", 8)
    chart_card(
        "Run leaders",
        "Demo cohort · all T20s",
        leaderboard_bar(rows, "Runs"),
        "home-run-leaders",
    )
with right:
    with st.container(border=True):
        section_header("Build status", "Phase 0–1 complete", card=True)
        st.markdown(
            """
            <div class="pipeline-step"><strong>Repo, venv & git</strong><span class="status done">DONE</span></div>
            <div class="pipeline-step"><strong>Cricsheet downloader</strong><span class="status done">DONE</span></div>
            <div class="pipeline-step"><strong>Option C design shell</strong><span class="status next">IN PROGRESS</span></div>
            <div class="pipeline-step"><strong>Ball-by-ball parser</strong><span class="status next">NEXT</span></div>
            <div class="pipeline-step"><strong>DuckDB star schema</strong><span class="status next">QUEUED</span></div>
            <div class="pipeline-step"><strong>Power BI companion</strong><span class="status next">QUEUED</span></div>
            """,
            unsafe_allow_html=True,
        )
        st.caption("The interface is running on illustrative data while the Cricsheet ZIPs are added.")

feature_grid(
    [
        {"icon": "👤", "title": "Player profiles", "text": "Career, format splits, phase intent, dismissals and recent innings in one shareable view."},
        {"icon": "📊", "title": "Leaderboards", "text": "Runs, averages, strike rates and wickets across the demo cohort — ready for the full database."},
        {"icon": "⚖️", "title": "Compare players", "text": "Radar and percentile comparisons for two players, with role-aware benchmarks."},
        {"icon": "🏏", "title": "Match scorecards", "text": "Ball-by-ball scorecards, turning points and venue context for every match."},
        {"icon": "🎯", "title": "Phase analysis", "text": "Powerplay, middle and death splits for batting and bowling, not just season totals."},
        {"icon": "📈", "title": "Power BI report", "text": "The 2024 tournament report stays as a companion tab, rebuilt on a clean star schema."},
    ]
)
