"""Reusable layout blocks for the Option C interface."""

from __future__ import annotations

import streamlit as st
from utils.data import is_demo
from utils.format import esc, fmt_dec, fmt_int, initials, score
from utils.theme import PLOTLY_CONFIG


def topbar(active: str = "Home") -> None:
    demo = is_demo()
    sub = "Performance analytics · demo build" if demo else "Performance analytics · Cricsheet"
    meta = "DEMO DATA" if demo else "CRICSHEET DATA"
    st.markdown(
        f"""
        <div class="t20-topbar">
          <div class="t20-brand">
            <div class="t20-brand-mark">T20</div>
            <div>
              <div class="t20-brand-name">Player Intelligence</div>
              <div class="t20-brand-sub">{sub}</div>
            </div>
          </div>
          <div class="t20-topbar-meta">
            <span class="live-dot"></span>
            {meta}
            <span style="opacity:.4">/</span>
            {esc(active.upper())}
          </div>
        </div>
        """,
        unsafe_allow_html=True,
    )


def sidebar_brand() -> None:
    st.markdown(
        """
        <div class="sidebar-brand">
          <div class="brand-mark">T20</div>
          <div>
            <strong>Player Intelligence</strong>
            <span>Option C · dark analytics</span>
          </div>
        </div>
        <div class="sidebar-rule"></div>
        """,
        unsafe_allow_html=True,
    )


def demo_banner() -> None:
    st.markdown(
        """
        <div class="demo-banner">
          <span class="demo-pill">DEMO</span>
          <span><strong>Illustrative player data.</strong> The Cricsheet database is not available in this checkout, so the interface is showing sample players for layout review.</span>
        </div>
        """,
        unsafe_allow_html=True,
    )


def player_hero(player: dict, split: dict, format_name: str) -> None:
    kind = player.get("kind", "batting")
    is_batting = kind in {"batting", "allrounder"}
    primary_label = "Runs" if is_batting else "Wickets"
    primary_value = fmt_int(split.get("runs") if is_batting else split.get("wickets"))
    secondary_label = "SR" if is_batting else "Econ"
    secondary_value = fmt_dec(split.get("strike_rate") if is_batting else split.get("economy"))
    chips = [f'<span class="chip active">{esc(format_name)}</span>']
    for key in ("batting", "bowling"):
        value = player.get(key)
        if value and value != "—":
            chips.append(f'<span class="chip">{esc(value)}</span>')
    if player.get("age"):
        chips.append(f'<span class="chip">Age {esc(player["age"])}</span>')
    st.markdown(
        f"""
        <div class="player-hero">
          <div class="hero-avatar">{esc(initials(player["name"]))}</div>
          <div class="hero-copy">
            <div class="eyebrow">Player profile · {esc(format_name)}</div>
            <h1>{esc(player["name"])}</h1>
            <p class="subtitle">{esc(player["country"])} · {esc(player["role"])} · {esc(player["team"])}</p>
            <div class="chips">{"".join(chips)}</div>
          </div>
          <div class="hero-stat">
            <span class="label">{primary_label}</span>
            <span class="value">{primary_value}</span>
            <span class="delta">{secondary_label} {secondary_value}</span>
          </div>
        </div>
        """,
        unsafe_allow_html=True,
    )


def kpi_grid(items: list[dict]) -> None:
    cards = []
    for item in items:
        style = ' style="font-size:0.98rem;line-height:1.3;"' if item.get("small") else ""
        cards.append(
            f'<div class="kpi-card"><div class="kpi-label">{esc(item.get("label", ""))}</div>'
            f'<div class="kpi-value"{style}>{esc(item.get("value", "—"))}</div>'
            f'<div class="kpi-sub">{esc(item.get("sub", ""))}</div></div>'
        )
    st.markdown(f'<div class="kpi-grid">{"".join(cards)}</div>', unsafe_allow_html=True)


def section_header(title: str, hint: str = "", card: bool = False) -> None:
    klass = "section-head card-head" if card else "section-head"
    st.markdown(
        f'<div class="{klass}"><h2>{esc(title)}</h2><p>{esc(hint)}</p></div>',
        unsafe_allow_html=True,
    )


def chart_card(title: str, hint: str, fig, key: str) -> None:
    with st.container(border=True):
        section_header(title, hint, card=True)
        st.plotly_chart(fig, width="stretch", config=PLOTLY_CONFIG, key=key)


def recent_table(player: dict, mode: str = "batting") -> None:
    if mode == "bowling":
        head = "<th>Opponent</th><th>O</th><th>R</th><th>W</th><th>Econ</th><th>Result</th><th>Venue</th><th>Date</th>"
        rows = []
        for row in player.get("recent_bowling", []):
            result = str(row.get("result", "")).upper()
            klass = "w" if result == "W" else "l" if result == "L" else "nr"
            rows.append(
                "<tr>"
                f'<td class="opp">{esc(row.get("opponent", ""))}</td>'
                f'<td class="muted">{esc(row.get("overs", ""))}</td>'
                f'<td>{esc(row.get("runs", ""))}</td>'
                f'<td class="strong">{esc(row.get("wickets", ""))}</td>'
                f'<td>{fmt_dec(row.get("economy"))}</td>'
                f'<td><span class="result {klass}">{esc(result)}</span></td>'
                f'<td class="muted">{esc(row.get("venue", ""))}</td>'
                f'<td class="muted">{esc(row.get("date", ""))}</td>'
                "</tr>"
            )
    else:
        head = "<th>Opponent</th><th>Runs</th><th>Balls</th><th>SR</th><th>Result</th><th>Venue</th><th>Date</th>"
        rows = []
        for row in player.get("recent", []):
            result = str(row.get("result", "")).upper()
            klass = "w" if result == "W" else "l" if result == "L" else "nr"
            rows.append(
                "<tr>"
                f'<td class="opp">{esc(row.get("opponent", ""))}</td>'
                f'<td class="strong">{score(row.get("runs"), bool(row.get("not_out")))}</td>'
                f'<td class="muted">{esc(row.get("balls", ""))}</td>'
                f'<td>{fmt_dec(row.get("sr"))}</td>'
                f'<td><span class="result {klass}">{esc(result)}</span></td>'
                f'<td class="muted">{esc(row.get("venue", ""))}</td>'
                f'<td class="muted">{esc(row.get("date", ""))}</td>'
                "</tr>"
            )
    st.markdown(
        f'<div class="table-wrap"><table class="t20-table"><thead><tr>{head}</tr></thead><tbody>{"".join(rows)}</tbody></table></div>',
        unsafe_allow_html=True,
    )


def feature_grid(items: list[dict]) -> None:
    cards = "".join(
        f'<div class="feature-card"><div class="feature-icon">{esc(item.get("icon", "•"))}</div>'
        f'<strong>{esc(item.get("title", ""))}</strong>'
        f'<p>{esc(item.get("text", ""))}</p></div>'
        for item in items
    )
    st.markdown(f'<div class="feature-grid">{cards}</div>', unsafe_allow_html=True)


def footer() -> None:
    demo = is_demo()
    source = "Demo data for layout review" if demo else "Data provided by Cricsheet · all men's T20Is + IPL"
    st.markdown(
        f"""
        <div class="t20-footer">
          <span>T20 Player Intelligence · Option C design build</span>
          <span>{source}</span>
        </div>
        """,
        unsafe_allow_html=True,
    )
