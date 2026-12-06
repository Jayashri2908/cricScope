"""T20 Player Intelligence — Streamlit entrypoint.

Run from the repository root:
    streamlit run app/Home.py
"""

from __future__ import annotations

import streamlit as st
from components.layout import footer, sidebar_brand
from utils.theme import inject_theme

st.set_page_config(
    page_title="T20 Player Intelligence",
    page_icon="🏏",
    layout="wide",
    initial_sidebar_state="expanded",
)

inject_theme()

with st.sidebar:
    sidebar_brand()

pages = [
    st.Page("views/0_Home.py", title="Home", icon="🏠", default=True, url_path="overview"),
    st.Page("views/1_Player_Profile.py", title="Player Profile", icon="👤", url_path="profile"),
    st.Page("views/2_Leaderboards.py", title="Leaderboards", icon="🏆", url_path="leaderboards"),
]
navigation = st.navigation(pages)
navigation.run()

footer()
