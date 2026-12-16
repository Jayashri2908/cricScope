"""Player profile page for the Option C interface."""

from __future__ import annotations

import streamlit as st
from components.charts import (
    dismissal_donut,
    phase_bars,
    phase_radar,
    recent_form,
    runs_by_season,
    wickets_by_season,
)
from components.layout import (
    chart_card,
    demo_banner,
    kpi_grid,
    player_hero,
    recent_table,
    section_header,
    topbar,
)
from utils.data import FORMATS, get_player, get_player_split, is_demo, list_players
from utils.format import fmt_dec, fmt_int


def _first(value):
    if isinstance(value, list):
        return value[0] if value else None
    return value


topbar("Player Profile")
if is_demo():
    demo_banner()

players = list_players()
player_ids = [player["id"] for player in players]
player_names = {player["id"]: player["name"] for player in players}
requested = _first(st.query_params.get("player")) or "ba607b88"
default_index = player_ids.index(requested) if requested in player_ids else 0

selected_id = st.selectbox(
    "Player",
    player_ids,
    index=default_index,
    format_func=lambda pid: player_names.get(pid, pid),
)
format_name = st.segmented_control(
    "Format",
    FORMATS,
    default="All T20s",
    key="profile-format",
) or "All T20s"

if _first(st.query_params.get("player")) != selected_id:
    st.query_params["player"] = selected_id

include_super_over = st.checkbox(
    "Include Super Over stats",
    key="profile-include-super-over",
    disabled=is_demo(),
    help=(
        "Super Over innings are excluded from career stats by default. "
        "Tick to include them in this profile."
        + (" Demo data has no Super Over records." if is_demo() else "")
    ),
)
player = get_player(selected_id, include_super_over=include_super_over)
split = get_player_split(player, format_name)
player_hero(player, split, format_name)

kind = player["kind"]
is_batting = kind in {"batting", "allrounder"}
is_bowling = kind in {"bowling", "allrounder"}

if kind == "batting":
    primary = [
        {"label": "Matches", "value": fmt_int(split["matches"]), "sub": "career"},
        {"label": "Innings", "value": fmt_int(split["innings"]), "sub": format_name},
        {"label": "Runs", "value": fmt_int(split["runs"]), "sub": "career"},
        {"label": "Average", "value": fmt_dec(split["average"]), "sub": "per dismissal"},
        {"label": "Strike rate", "value": fmt_dec(split["strike_rate"]), "sub": "runs per 100 balls"},
    ]
    secondary = [
        {"label": "Fifties", "value": fmt_int(split["fifties"]), "sub": "career"},
        {"label": "Hundreds", "value": fmt_int(split["hundreds"]), "sub": "career"},
        {"label": "High score", "value": split["high_score"], "sub": "best innings"},
        {"label": "Not outs", "value": fmt_int(split["not_outs"]), "sub": "career"},
        {"label": "Balls faced", "value": fmt_int(split["balls_faced"]), "sub": "career"},
    ]
elif kind == "bowling":
    primary = [
        {"label": "Matches", "value": fmt_int(split["matches"]), "sub": "career"},
        {"label": "Innings", "value": fmt_int(split["innings"]), "sub": format_name},
        {"label": "Wickets", "value": fmt_int(split["wickets"]), "sub": "career"},
        {"label": "Economy", "value": fmt_dec(split["economy"]), "sub": "runs per over"},
        {"label": "Bowl avg", "value": fmt_dec(split["bowling_average"]), "sub": "runs per wicket"},
    ]
    secondary = [
        {"label": "Bowl SR", "value": fmt_dec(split["bowling_sr"]), "sub": "balls per wicket"},
        {"label": "Best", "value": split["best_bowling"], "sub": "innings"},
        {"label": "Catches", "value": fmt_int(player["catches"]), "sub": "career"},
        {"label": "Run outs", "value": fmt_int(player["run_outs"]), "sub": "career"},
        {"label": "Runs", "value": fmt_int(split["runs"]), "sub": "batting"},
    ]
else:
    primary = [
        {"label": "Matches", "value": fmt_int(split["matches"]), "sub": "career"},
        {"label": "Runs", "value": fmt_int(split["runs"]), "sub": "career"},
        {"label": "Wickets", "value": fmt_int(split["wickets"]), "sub": "career"},
        {"label": "Bat SR", "value": fmt_dec(split["strike_rate"]), "sub": "runs per 100 balls"},
        {"label": "Economy", "value": fmt_dec(split["economy"]), "sub": "runs per over"},
    ]
    secondary = [
        {"label": "Bat avg", "value": fmt_dec(split["average"]), "sub": "per dismissal"},
        {"label": "Bowl avg", "value": fmt_dec(split["bowling_average"]), "sub": "runs per wicket"},
        {"label": "High score", "value": split["high_score"], "sub": "best innings"},
        {"label": "Best bowling", "value": split["best_bowling"], "sub": "innings"},
        {"label": "50s / 100s", "value": f"{fmt_int(split['fifties'])} / {fmt_int(split['hundreds'])}", "sub": "career"},
    ]

kpi_grid(primary)
kpi_grid(secondary)

overview_tab, batting_tab, bowling_tab, fielding_tab, recent_tab = st.tabs(
    ["Overview", "Batting", "Bowling", "Fielding", "Recent"]
)

with overview_tab:
    left, right = st.columns(2)
    with left:
        if is_bowling and not is_batting:
            chart_card("Wickets by season", f"{format_name} season split", wickets_by_season(split), f"overview-wkts-{selected_id}-{format_name}")
        else:
            chart_card("Runs by season", f"{format_name} season split", runs_by_season(split), f"overview-runs-{selected_id}-{format_name}")
    with right:
        phase_values = split.get("phase_sr") if is_batting else split.get("phase_econ")
        phase_label = "Strike rate" if is_batting else "Economy"
        benchmark = (
            {"Powerplay": 130, "Middle": 130, "Death": 150, "vs Pace": 135, "vs Spin": 130, "Chase": 135}
            if is_batting
            else {"Powerplay": 7.5, "Middle": 7.5, "Death": 8.5, "vs Pace": 7.8, "vs Spin": 7.4, "Chase": 7.8}
        )
        chart_card(
            f"{phase_label} by phase",
            f"{format_name} · phase benchmark",
            phase_radar(phase_values, phase_label, benchmark),
            f"overview-radar-{selected_id}-{format_name}",
        )
    left, right = st.columns(2)
    with left:
        mode = "bowling" if (is_bowling and not is_batting) else "batting"
        chart_card(
            "Dismissal mix" if mode == "batting" else "Wicket types",
            "How the player is dismissed" if mode == "batting" else "How the player takes wickets",
            dismissal_donut(split, mode),
            f"overview-donut-{selected_id}-{format_name}",
        )
    with right:
        mode = "bowling" if (is_bowling and not is_batting) else "batting"
        chart_card(
            "Recent form",
            "Last five innings · green = win, pink = loss",
            recent_form(split, mode),
            f"overview-form-{selected_id}-{format_name}",
        )

with batting_tab:
    if not is_batting:
        st.info("This player has no batting sample in the selected format.")
    else:
        chart_card("Runs by season", "Season-by-season run output", runs_by_season(split), f"bat-runs-{selected_id}-{format_name}")
        left, right = st.columns(2)
        with left:
            chart_card("Strike rate by phase", "Intent across the innings", phase_bars(split["phase_sr"], "Strike rate"), f"bat-phase-{selected_id}-{format_name}")
        with right:
            chart_card("Dismissal mix", "Career dismissal types", dismissal_donut(split, "batting"), f"bat-donut-{selected_id}-{format_name}")
        section_header("Recent batting", "Last five innings")
        recent_table(split, "batting")

with bowling_tab:
    if not is_bowling:
        st.info("This player has no bowling sample in the selected format.")
    else:
        chart_card("Wickets by season", "Season-by-season wicket output", wickets_by_season(split), f"bowl-wkts-{selected_id}-{format_name}")
        left, right = st.columns(2)
        with left:
            chart_card("Economy by phase", "Lower is better", phase_bars(split["phase_econ"], "Economy"), f"bowl-phase-{selected_id}-{format_name}")
        with right:
            chart_card("Wicket types", "How wickets are taken", dismissal_donut(split, "bowling"), f"bowl-donut-{selected_id}-{format_name}")
        section_header("Recent bowling", "Last five spells")
        recent_table(split, "bowling")

with fielding_tab:
    section_header("Fielding", "Career fielding contribution")
    kpi_grid(
        [
            {"label": "Catches", "value": fmt_int(split["catches"]), "sub": format_name},
            {"label": "Stumpings", "value": fmt_int(split["stumpings"]), "sub": format_name},
            {"label": "Run outs", "value": fmt_int(split["run_outs"]), "sub": format_name},
            {"label": "Matches", "value": fmt_int(split["matches"]), "sub": format_name},
            {"label": "Innings", "value": fmt_int(split["innings"]), "sub": format_name},
        ]
    )
    st.caption("Fielding credits are derived from Cricsheet wicket records; run-out assists are tracked separately.")

with recent_tab:
    if is_batting:
        section_header("Recent batting", "Last five innings")
        chart_card("Recent scores", "Green = win, pink = loss", recent_form(split, "batting"), f"recent-bat-{selected_id}-{format_name}")
        recent_table(split, "batting")
    if is_bowling:
        section_header("Recent bowling", "Last five spells")
        chart_card("Recent wickets", "Green = win, pink = loss", recent_form(split, "bowling"), f"recent-bowl-{selected_id}-{format_name}")
        recent_table(split, "bowling")

st.markdown("---")
share = st.columns([3, 1])
with share[0]:
    st.caption("Share this profile by appending the player id to the app URL.")
    st.code(f"?player={selected_id}", language="text")
with share[1]:
    st.caption("Data mode")
    st.code("demo" if is_demo() else "Cricsheet DuckDB", language="text")
