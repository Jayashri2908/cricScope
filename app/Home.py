"""CricScope — Streamlit entrypoint.

Run from the repository root:
    streamlit run app/Home.py
"""

from __future__ import annotations

import streamlit as st
from components.layout import footer, sidebar_brand
from utils.data import ensure_database
from utils.theme import inject_theme

st.set_page_config(
    page_title="CricScope — T20 Player Intelligence",
    page_icon="🏏",
    layout="wide",
    initial_sidebar_state="expanded",
)

inject_theme()

_, database_error = ensure_database()
if database_error:
    st.error(database_error)

with st.sidebar:
    sidebar_brand()

pages = [
    st.Page("views/0_Home.py", title="Home", icon="🏠", default=True, url_path="overview"),
    st.Page("views/1_Player_Profile.py", title="Player Profile", icon="👤", url_path="profile"),
    st.Page("views/2_Leaderboards.py", title="Leaderboards", icon="🏆", url_path="leaderboards"),
    st.Page("views/3_Compare.py", title="Compare Players", icon="⚖️", url_path="compare"),
    st.Page("views/4_Match_Scorecard.py", title="Match Scorecard", icon="🏏", url_path="matches"),
    st.Page("views/5_Teams.py", title="Teams", icon="🛡️", url_path="teams"),
    st.Page("views/6_Tournament.py", title="Tournament Report", icon="🏟️", url_path="tournament"),
    st.Page("views/7_About.py", title="About / Data", icon="ℹ️", url_path="about"),
]
navigation = st.navigation(pages)
navigation.run()

footer()
