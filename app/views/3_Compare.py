"""Compare players page for the Option C interface."""

from __future__ import annotations

import streamlit as st
from components.charts import compare_radar
from components.layout import (
    chart_card,
    demo_banner,
    kpi_grid,
    section_header,
    topbar,
)
from utils.data import FORMATS, get_player, get_player_split, is_demo, list_players
from utils.format import esc, fmt_dec, fmt_int, initials

MAX_PLAYERS = 3
DEFAULT_IDS = ["ba607b88", "740742ef", "462411b3"]


def _indexed(players: list[dict]) -> list[dict]:
    """Index the selected cohort on each metric; higher is better."""
    maxes = {
        "Runs": max((player["runs"] for player in players), default=0) or 1,
        "Average": max((player["average"] for player in players), default=0) or 1,
        "Strike rate": max((player["strike_rate"] for player in players), default=0) or 1,
        "Wickets": max((player["wickets"] for player in players), default=0) or 1,
        "Matches": max((player["matches"] for player in players), default=0) or 1,
    }
    economies = [
        player["economy"]
        for player in players
        if player["wickets"] > 0 and player["economy"] > 0
    ]
    high = max(economies, default=0)
    low = min(economies, default=0)
    series = []
    for player in players:
        values = {
            "Runs": 100 * player["runs"] / maxes["Runs"],
            "Average": 100 * player["average"] / maxes["Average"],
            "Strike rate": 100 * player["strike_rate"] / maxes["Strike rate"],
            "Wickets": 100 * player["wickets"] / maxes["Wickets"],
            "Matches": 100 * player["matches"] / maxes["Matches"],
        }
        if player["wickets"] > 0 and player["economy"] > 0 and high > low:
            values["Economy"] = 100 * (high - player["economy"]) / (high - low)
        elif player["wickets"] > 0 and player["economy"] > 0:
            values["Economy"] = 100
        else:
            values["Economy"] = 0
        series.append({"name": player["name"], "values": values})
    return series


topbar("Compare")
if is_demo():
    demo_banner()

st.markdown(
    """
    <div class="home-hero" style="grid-template-columns:1fr;padding:24px 26px;">
      <div class="hero-copy">
        <div class="eyebrow">Compare · up to three players</div>
        <h1 style="font-size:clamp(1.8rem,3.2vw,2.6rem);margin-bottom:8px;">Put the careers <span class="grad">side by side.</span></h1>
        <p class="subtitle">Pick up to three players and a format. The radar indexes each metric to the selected group, so a score of 100 is the group best; economy is inverted because lower is better.</p>
      </div>
    </div>
    """,
    unsafe_allow_html=True,
)

players = list_players()
name_map = {player["id"]: player["name"] for player in players}
available = [player["id"] for player in players]
defaults = [player_id for player_id in DEFAULT_IDS if player_id in available][:MAX_PLAYERS]
if not defaults and available:
    defaults = available[:2]

selected = st.multiselect(
    "Players",
    available,
    default=defaults,
    max_selections=MAX_PLAYERS,
    format_func=lambda player_id: name_map.get(player_id, player_id),
    placeholder="Search the top 250 players by matches",
)
format_name = st.segmented_control("Format", FORMATS, default="All T20s", key="compare-format") or "All T20s"

if not selected:
    st.info("Select at least one player to build the comparison.")
    st.stop()

profiles = []
for player_id in selected:
    player = get_player(player_id)
    if not player:
        continue
    split = get_player_split(player, format_name)
    profiles.append({**player, **split})

if not profiles:
    st.warning("No profile data is available for the selected players.")
    st.stop()

leader = max(profiles, key=lambda player: player["runs"])


def _surname(name: str) -> str:
    parts = str(name).split()
    return parts[-1] if parts else str(name)


kpi_grid(
    [
        {"label": "Players", "value": fmt_int(len(profiles)), "sub": format_name},
        {"label": "Most runs", "value": _surname(leader["name"]), "sub": f"{fmt_int(leader['runs'])} runs", "small": True},
        {
            "label": "Best average",
            "value": _surname(max(profiles, key=lambda player: player["average"])["name"]),
            "sub": fmt_dec(max(player["average"] for player in profiles)),
            "small": True,
        },
        {
            "label": "Most wickets",
            "value": _surname(max(profiles, key=lambda player: player["wickets"])["name"]),
            "sub": fmt_int(max(player["wickets"] for player in profiles)),
            "small": True,
        },
        {
            "label": "Best economy",
            "value": _surname(
                min(
                    (player for player in profiles if player["wickets"] > 0 and player["economy"] > 0),
                    key=lambda player: player["economy"],
                    default={"name": "—"},
                )["name"]
            ),
            "sub": fmt_dec(
                min(
                    (player["economy"] for player in profiles if player["wickets"] > 0 and player["economy"] > 0),
                    default=0,
                )
            ),
            "small": True,
        },
    ]
)

left, right = st.columns([1.15, 1])
with left:
    chart_card(
        "Shape of the career",
        f"{format_name} · indexed to the selected group",
        compare_radar(_indexed(profiles)),
        "compare-radar",
    )
with right:
    with st.container(border=True):
        section_header("Head to head", f"{format_name} career totals", card=True)
        rows = []
        for player in profiles:
            rows.append(
                "<tr>"
                f'<td class="opp"><strong>{esc(player["name"])}</strong><br><span class="muted">{esc(player["country"])} · {esc(player["role"])}</span></td>'
                f'<td>{fmt_int(player["matches"])}</td>'
                f'<td class="strong">{fmt_int(player["runs"])}</td>'
                f'<td>{fmt_dec(player["average"])}</td>'
                f'<td>{fmt_dec(player["strike_rate"])}</td>'
                f'<td>{fmt_int(player["wickets"])}</td>'
                f'<td>{fmt_dec(player["economy"], 2)}</td>'
                "</tr>"
            )
        st.markdown(
            '<div class="table-wrap"><table class="t20-table"><thead><tr><th>Player</th><th>M</th><th>Runs</th><th>Avg</th><th>SR</th><th>Wkts</th><th>Econ</th></tr></thead>'
            f'<tbody>{"".join(rows)}</tbody></table></div>',
            unsafe_allow_html=True,
        )

section_header("Player cards", "Tap a card to open the full profile")
columns = st.columns(len(profiles))
for column, player in zip(columns, profiles, strict=False):
    with column:
        with st.container(border=True):
            st.markdown(
                f"""
                <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;">
                  <div class="hero-avatar" style="width:48px;height:48px;font-size:14px;">{esc(initials(player["name"]))}</div>
                  <div>
                    <div class="strong" style="font-size:1.02rem;">{esc(player["name"])}</div>
                    <div class="muted" style="font-size:.78rem;">{esc(player["country"])} · {esc(player["team"])}</div>
                  </div>
                </div>
                <div class="muted" style="font-size:.8rem;line-height:1.9;">
                  Matches <strong style="float:right;color:var(--text);">{fmt_int(player["matches"])}</strong><br>
                  Runs <strong style="float:right;color:var(--text);">{fmt_int(player["runs"])}</strong><br>
                  Average <strong style="float:right;color:var(--text);">{fmt_dec(player["average"])}</strong><br>
                  Strike rate <strong style="float:right;color:var(--text);">{fmt_dec(player["strike_rate"])}</strong><br>
                  Wickets <strong style="float:right;color:var(--text);">{fmt_int(player["wickets"])}</strong><br>
                  Economy <strong style="float:right;color:var(--text);">{fmt_dec(player["economy"], 2)}</strong>
                </div>
                """,
                unsafe_allow_html=True,
            )
            if st.button("Open profile", key=f"compare-open-{player['id']}", width="stretch"):
                st.query_params["player"] = player["id"]
                st.switch_page("views/1_Player_Profile.py")
