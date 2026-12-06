"""Leaderboards page for the Option C interface."""

from __future__ import annotations

import streamlit as st
from components.charts import leaderboard_bar
from components.layout import (
    chart_card,
    demo_banner,
    kpi_grid,
    section_header,
    topbar,
)
from utils.data import LEADERBOARD_METRICS, get_leaderboard, is_demo
from utils.format import esc, fmt_dec, fmt_int


def open_player(player_id: str) -> None:
    st.query_params["player"] = player_id
    st.switch_page("views/1_Player_Profile.py")


def _fmt_metric(value: float, metric: str) -> str:
    return fmt_int(value) if metric in {"Runs", "Wickets"} else fmt_dec(value)


topbar("Leaderboards")
if is_demo():
    demo_banner()

st.markdown(
    """
    <div class="home-hero" style="grid-template-columns:1fr;padding:24px 26px;">
      <div class="hero-copy">
        <div class="eyebrow">Leaderboards · all T20s</div>
        <h1 style="font-size:clamp(1.8rem,3.2vw,2.6rem);margin-bottom:8px;">Who leads the <span class="grad">T20 game?</span></h1>
        <p class="subtitle">Career leaderboards across all men's T20 internationals and five franchise leagues. Switch between runs, average, strike rate and wickets; thresholds keep small samples off the board.</p>
      </div>
    </div>
    """,
    unsafe_allow_html=True,
)

metric = st.segmented_control(
    "Metric",
    list(LEADERBOARD_METRICS.keys()),
    default="Runs",
    key="leaderboard-metric",
) or "Runs"
spec = LEADERBOARD_METRICS[metric]
rows = get_leaderboard(metric, 10)

leader = rows[0] if rows else None
values = [row["value"] for row in rows]
kpi_grid(
    [
        {"label": "Metric", "value": spec["label"], "sub": "selected"},
        {"label": "Leader", "value": leader["name"] if leader else "—", "sub": leader["team"] if leader else "no data"},
        {"label": "Top value", "value": fmt_dec(leader["value"]) if leader and metric in {"Average", "Strike rate"} else fmt_int(leader["value"]) if leader else "—", "sub": "career"},
        {"label": "Cohort", "value": fmt_int(len(rows)), "sub": "players shown"},
        {"label": "Median", "value": _fmt_metric(sorted(values)[len(values) // 2], metric) if values else "—", "sub": "of shown values"},
    ]
)

left, right = st.columns([1.5, 1])
with left:
    chart_card(
        f"{spec['label']} leaders",
        "All T20s · top 10",
        leaderboard_bar(rows, spec["label"]),
        f"leaderboard-chart-{metric}",
    )
with right:
    with st.container(border=True):
        section_header("Table", "Top 10", card=True)
        table_rows = []
        for index, row in enumerate(rows, start=1):
            value = fmt_int(row["value"]) if metric in {"Runs", "Wickets"} else fmt_dec(row["value"])
            table_rows.append(
                "<tr>"
                f'<td class="muted">{index}</td>'
                f'<td class="opp">{esc(row["name"])}</td>'
                f'<td class="muted">{esc(row["country"])}</td>'
                f'<td class="strong">{value}</td>'
                "</tr>"
            )
        st.markdown(
            f'<div class="table-wrap"><table class="t20-table"><thead><tr><th>#</th><th>Player</th><th>Country</th><th>{esc(spec["label"])}</th></tr></thead><tbody>{"".join(table_rows)}</tbody></table></div>',
            unsafe_allow_html=True,
        )

section_header("Open a profile", "Jump from the leaderboard into a full player view")
if rows:
    ids = [row["id"] for row in rows]
    names = {row["id"]: row["name"] for row in rows}
    selected = st.selectbox(
        "Player",
        ids,
        format_func=lambda pid: names.get(pid, pid),
        label_visibility="collapsed",
    )
    if st.button("Open selected profile", width="content"):
        open_player(selected)
