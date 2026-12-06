"""About / data methodology page."""

from __future__ import annotations

import streamlit as st
from components.layout import feature_grid, kpi_grid, section_header, topbar
from utils.data import data_status

status = data_status()

topbar("About the data")

st.markdown(
    """
    <div class="home-hero" style="grid-template-columns:1fr;padding:24px 26px;">
      <div class="hero-copy">
        <div class="eyebrow">About · methodology and coverage</div>
        <h1 style="font-size:clamp(1.8rem,3.2vw,2.6rem);margin-bottom:8px;">Built on <span class="grad">ball-by-ball data.</span></h1>
        <p class="subtitle">CricScope is a portfolio project that turns the Cricsheet delivery record into player, team and match analysis across all men's T20 internationals and five franchise leagues.</p>
      </div>
    </div>
    """,
    unsafe_allow_html=True,
)

kpi_grid(
    [
        {"label": "Matches", "value": f"{status['matches']:,}", "sub": "parsed and validated"},
        {"label": "Deliveries", "value": f"{status['deliveries'] / 1_000_000:.2f}M", "sub": "ball-by-ball records"},
        {"label": "Players", "value": f"{status['players']:,}", "sub": "Cricsheet identities"},
        {"label": "Comps", "value": "6", "sub": "T20Is + 5 leagues"},
    ]
)

section_header("What the app covers", "Four connected views of the same ball-by-ball record")
feature_grid(
    [
        {
            "icon": "👤",
            "title": "Player profiles",
            "text": "Career totals, format splits, phase strike rates and economy, dismissal mix, recent form and a full innings log.",
        },
        {
            "icon": "⚖️",
            "title": "Comparisons",
            "text": "Up to three players side by side on a group-indexed radar and a head-to-head table, with format switching.",
        },
        {
            "icon": "🏏",
            "title": "Match centre",
            "text": "Both innings, batting and bowling cards, fall of wickets, partnerships and the match result.",
        },
        {
            "icon": "🏆",
            "title": "Teams and leaderboards",
            "text": "Career leaderboards, team records, top performers and recent results across the covered competitions.",
        },
    ]
)

left, right = st.columns(2)
with left:
    with st.container(border=True):
        section_header("Data source", "Cricsheet", card=True)
        st.markdown(
            """
            All ball-by-ball data comes from **Cricsheet** (<https://cricsheet.org/>), which publishes structured match files under an open licence.

            **Data provided by Cricsheet.** No Cricbuzz, ESPNcricinfo or other site is scraped. No copyrighted logos or player photographs are used; avatars are generated initials.

            The pipeline downloads the men's T20I, IPL, BBL, CPL, SA20 and ILT20 JSON archives plus the Cricsheet people register, parses every delivery, and builds a DuckDB star schema with career, phase and match views.
            """
        )
with right:
    with st.container(border=True):
        section_header("Coverage caveats", "Read the numbers in context", card=True)
        st.markdown(
            """
            - Totals are **Cricsheet-covered totals**, not official career totals. Cricsheet withholds some matches, including a number of men's T20Is and part of the 2024 World Cup.
            - Afghanistan players are absent from the 2024 World Cup sample because those matches are withheld at source.
            - The 2026 World Cup's published leaders are present and reconcile with the source.
            - Player identities follow Cricsheet IDs. A small number of players have duplicate identities across historical files; the app uses the highest-volume identity for featured players.
            - League and international totals are combined only when the **All T20s** filter is selected.
            """
        )

section_header("How the metrics are built", "Transparent definitions")
st.markdown(
    """
    | Metric | Definition |
    |---|---|
    | Runs | Batter runs, excluding extras |
    | Batting average | Runs / dismissals |
    | Strike rate | Runs / balls faced × 100 |
    | Wickets | Bowler-credited wickets; run-outs are excluded |
    | Economy | Runs conceded / legal balls × 6 |
    | Bowling average | Runs conceded / wickets |
    | Bowling strike rate | Legal balls / wickets |
    | Phase | Powerplay (overs 1–6), Middle (7–15), Death (16–20); Super Overs excluded from phase splits |
    | High score | Best innings; the not-out marker is preserved where the source provides it |
    """
)

section_header("Stack", "Reproducible from raw JSON to the browser")
st.markdown(
    """
    - **Pipeline:** Python 3.13, requests, pandas, PyArrow
    - **Storage:** DuckDB star schema plus Parquet Power BI marts
    - **App:** Streamlit, Plotly, custom Option C dark analytics theme
    - **Quality:** pytest scoring tests, 19/19 parser checks, 35/35 aggregate checks
    - **Companion:** the original 2024 Power BI report is retained in `legacy/2024/`; its star schema and DAX are documented in `powerbi/model.md`, and the native Tournament Report tab rebuilds it for five presets
    """
)

st.markdown(
    """
    <div class="demo-banner" style="margin-top:18px;">
      <span class="demo-pill">NOTE</span>
      <span>This is an independent portfolio project, not affiliated with the ICC, BCCI, IPL or Cricsheet. Player metadata is curated for display and will be enriched from open sources with attribution.</span>
    </div>
    """,
    unsafe_allow_html=True,
)
