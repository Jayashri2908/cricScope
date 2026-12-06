"""Plotly chart builders for the Option C interface."""

from __future__ import annotations

import plotly.graph_objects as go
from utils.theme import COLORS

PALETTE = [COLORS["cyan"], COLORS["lime"], COLORS["pink"], COLORS["blue"], "#64748b"]


def _style(fig: go.Figure, height: int = 320) -> go.Figure:
    fig.update_layout(
        template="t20_dark",
        height=height,
        margin=dict(l=10, r=12, t=12, b=10),
        paper_bgcolor="rgba(0,0,0,0)",
        plot_bgcolor="rgba(0,0,0,0)",
        font=dict(family="Inter, sans-serif", size=11, color=COLORS["muted"]),
        showlegend=False,
        hoverlabel=dict(bgcolor=COLORS["surface"], font=dict(size=11, color=COLORS["text"])),
    )
    fig.update_xaxes(showgrid=False, zeroline=False, linecolor="rgba(255,255,255,0.08)")
    fig.update_yaxes(gridcolor=COLORS["grid"], zeroline=False, linecolor="rgba(255,255,255,0.08)")
    return fig


def runs_by_season(player: dict, key: str = "runs") -> go.Figure:
    rows = player.get("season_runs", [])
    seasons = [row["season"] for row in rows]
    values = [row.get(key, 0) for row in rows]
    fig = go.Figure(
        go.Bar(
            x=seasons,
            y=values,
            marker=dict(
                color=values,
                colorscale=[[0, COLORS["blue"]], [0.55, COLORS["cyan"]], [1, COLORS["lime"]]],
                line=dict(width=0),
            ),
            text=values,
            textposition="outside",
            textfont=dict(size=10, color=COLORS["muted"]),
            hovertemplate="%{x}: <b>%{y}</b><extra></extra>",
        )
    )
    if values:
        average = sum(values) / len(values)
        fig.add_hline(
            y=average,
            line_dash="dot",
            line_color=COLORS["lime"],
            line_width=1,
            annotation_text=f"avg {average:,.0f}",
            annotation_font_color=COLORS["lime"],
            annotation_font_size=10,
        )
    fig.update_layout(bargap=0.38)
    return _style(fig, 320)


def wickets_by_season(player: dict) -> go.Figure:
    rows = player.get("season_wickets", [])
    seasons = [row["season"] for row in rows]
    values = [row.get("wickets", 0) for row in rows]
    fig = go.Figure(
        go.Bar(
            x=seasons,
            y=values,
            marker=dict(
                color=values,
                colorscale=[[0, COLORS["pink"]], [0.55, COLORS["cyan"]], [1, COLORS["lime"]]],
                line=dict(width=0),
            ),
            text=values,
            textposition="outside",
            textfont=dict(size=10, color=COLORS["muted"]),
            hovertemplate="%{x}: <b>%{y} wkts</b><extra></extra>",
        )
    )
    fig.update_layout(bargap=0.38)
    return _style(fig, 300)


def phase_radar(values: dict, label: str, benchmark: dict | None = None) -> go.Figure:
    categories = list(values.keys())
    r_values = list(values.values())
    theta = categories + [categories[0]]
    r_closed = r_values + [r_values[0]]
    fig = go.Figure()
    fig.add_trace(
        go.Scatterpolar(
            r=r_closed,
            theta=theta,
            fill="toself",
            name=label,
            line=dict(color=COLORS["cyan"], width=2),
            fillcolor="rgba(34, 211, 238, 0.16)",
            hovertemplate="%{theta}: <b>%{r}</b><extra></extra>",
        )
    )
    if benchmark:
        b_values = [benchmark.get(category, 0) for category in categories]
        fig.add_trace(
            go.Scatterpolar(
                r=b_values + [b_values[0]],
                theta=theta,
                name="Benchmark",
                line=dict(color=COLORS["lime"], width=1.4, dash="dot"),
                fillcolor="rgba(0,0,0,0)",
                hovertemplate="%{theta}: %{r}<extra>benchmark</extra>",
            )
        )
    fig.update_layout(
        polar=dict(
            domain=dict(x=[0.12, 0.84], y=[0.08, 0.94]),
            bgcolor="rgba(0,0,0,0)",
            radialaxis=dict(
                visible=True,
                gridcolor=COLORS["grid"],
                linecolor=COLORS["grid"],
                tickfont=dict(size=9, color=COLORS["muted"]),
            ),
            angularaxis=dict(
                gridcolor=COLORS["grid"],
                linecolor=COLORS["grid"],
                tickfont=dict(size=10, color=COLORS["text"]),
            ),
        ),
        showlegend=bool(benchmark),
        legend=dict(orientation="h", y=-0.08, x=0.5, xanchor="center", font=dict(size=10)),
    )
    return _style(fig, 360)


def phase_bars(values: dict, label: str) -> go.Figure:
    categories = list(values.keys())
    scores = list(values.values())
    fig = go.Figure(
        go.Bar(
            x=scores,
            y=categories,
            orientation="h",
            marker=dict(
                color=scores,
                colorscale=[[0, COLORS["pink"]], [0.5, COLORS["cyan"]], [1, COLORS["lime"]]],
                line=dict(width=0),
            ),
            text=scores,
            textposition="outside",
            textfont=dict(size=10, color=COLORS["muted"]),
            hovertemplate="%{y}: <b>%{x}</b><extra></extra>",
        )
    )
    fig.update_layout(bargap=0.42, xaxis=dict(range=[0, max(scores) * 1.22 if scores else 100]))
    return _style(fig, 300)


def dismissal_donut(player: dict, mode: str = "batting") -> go.Figure:
    source = player.get("dismissals" if mode == "batting" else "wicket_types", {})
    labels = list(source.keys())
    values = list(source.values())
    total = sum(values)
    fig = go.Figure(
        go.Pie(
            labels=labels,
            values=values,
            hole=0.64,
            marker=dict(colors=PALETTE, line=dict(color=COLORS["surface"], width=2)),
            textinfo="percent",
            textfont=dict(size=10, color=COLORS["text"]),
            hovertemplate="%{label}: <b>%{value}</b> (%{percent})<extra></extra>",
            sort=False,
        )
    )
    fig.update_layout(
        annotations=[
            dict(
                text=f"<b>{total}</b><br><span style='font-size:9px'>total</span>",
                x=0.5,
                y=0.5,
                showarrow=False,
                font=dict(size=22, color=COLORS["cyan"]),
            )
        ],
        showlegend=True,
        legend=dict(orientation="h", y=-0.06, x=0.5, xanchor="center", font=dict(size=10)),
    )
    return _style(fig, 330)


TEAM_SHORT = {
    "Afghanistan": "AFG",
    "Australia": "AUS",
    "Bangladesh": "BAN",
    "England": "ENG",
    "India": "IND",
    "Ireland": "IRE",
    "Namibia": "NAM",
    "Nepal": "NEP",
    "Netherlands": "NED",
    "New Zealand": "NZ",
    "Oman": "OMA",
    "Pakistan": "PAK",
    "Scotland": "SCO",
    "South Africa": "SA",
    "Sri Lanka": "SL",
    "United States": "USA",
    "United States of America": "USA",
    "United Arab Emirates": "UAE",
    "Papua New Guinea": "PNG",
    "Hong Kong": "HK",
    "West Indies": "WI",
}


def _short_team(name: str) -> str:
    return TEAM_SHORT.get(name, name[:3].upper())


def _short_venue(name: str, limit: int = 34) -> str:
    text = str(name)
    return text if len(text) <= limit else text[: limit - 1].rstrip() + "…"


def recent_form(player: dict, mode: str = "batting") -> go.Figure:
    rows = player.get("recent_bowling" if mode == "bowling" else "recent", [])
    opponents = [row.get("opponent", "") for row in rows]
    if mode == "bowling":
        values = [row.get("wickets", 0) for row in rows]
        custom = [[row.get("opponent", ""), f"{row.get('overs', 0)} ov · {row.get('economy', 0):.2f} econ"] for row in rows]
        hover = "<b>%{y} wkts</b><br>%{customdata[0]} · %{customdata[1]}<extra></extra>"
    else:
        values = [row.get("runs", 0) for row in rows]
        custom = [[row.get("opponent", ""), f"{row.get('balls', 0)} balls · SR {row.get('sr', 0):.1f}"] for row in rows]
        hover = "<b>%{y} runs</b><br>%{customdata[0]} · %{customdata[1]}<extra></extra>"
    colors = [COLORS["lime"] if str(row.get("result", "")).upper() == "W" else COLORS["pink"] for row in rows]
    fig = go.Figure(
        go.Bar(
            x=[_short_team(opponent) for opponent in opponents],
            y=values,
            marker=dict(color=colors, line=dict(width=0)),
            text=values,
            textposition="outside",
            textfont=dict(size=11, color=COLORS["text"]),
            customdata=custom,
            hovertemplate=hover,
        )
    )
    fig.update_layout(bargap=0.42)
    fig.update_xaxes(tickangle=0)
    return _style(fig, 290)


def compare_radar(series: list[dict]) -> go.Figure:
    """Radar comparing up to three players on group-indexed metrics (0-100)."""
    categories = ["Runs", "Average", "Strike rate", "Wickets", "Economy", "Matches"]
    theta = categories + [categories[0]]
    fig = go.Figure()
    for index, item in enumerate(series):
        values = [item["values"].get(category, 0) for category in categories]
        color = PALETTE[index % len(PALETTE)]
        fig.add_trace(
            go.Scatterpolar(
                r=values + [values[0]],
                theta=theta,
                fill="toself",
                name=item["name"],
                line=dict(color=color, width=2),
                fillcolor=_rgba(color, 0.12),
                hovertemplate="%{theta}: <b>%{r:.0f}</b><extra>" + item["name"] + "</extra>",
            )
        )
    fig.update_layout(
        polar=dict(
            domain=dict(x=[0.1, 0.86], y=[0.08, 0.94]),
            bgcolor="rgba(0,0,0,0)",
            radialaxis=dict(
                visible=True,
                range=[0, 100],
                gridcolor=COLORS["grid"],
                linecolor=COLORS["grid"],
                tickfont=dict(size=9, color=COLORS["muted"]),
            ),
            angularaxis=dict(
                gridcolor=COLORS["grid"],
                linecolor=COLORS["grid"],
                tickfont=dict(size=10, color=COLORS["text"]),
            ),
        ),
        showlegend=True,
        legend=dict(orientation="h", y=-0.1, x=0.5, xanchor="center", font=dict(size=10)),
    )
    return _style(fig, 380)


def _rgba(hex_color: str, alpha: float) -> str:
    value = hex_color.lstrip("#")
    red, green, blue = (int(value[i : i + 2], 16) for i in (0, 2, 4))
    return f"rgba({red}, {green}, {blue}, {alpha})"


def leaderboard_bar(rows: list[dict], metric: str) -> go.Figure:
    ordered = list(reversed(rows))
    names = [row["name"] for row in ordered]
    values = [row["value"] for row in ordered]
    fig = go.Figure(
        go.Bar(
            x=values,
            y=names,
            orientation="h",
            marker=dict(
                color=values,
                colorscale=[[0, COLORS["blue"]], [0.55, COLORS["cyan"]], [1, COLORS["lime"]]],
                line=dict(width=0),
            ),
            text=[f"{value:,.0f}" for value in values],
            textposition="outside",
            textfont=dict(size=10, color=COLORS["muted"]),
            hovertemplate="%{y}: <b>%{x}</b><extra>" + metric + "</extra>",
        )
    )
    fig.update_layout(bargap=0.38, xaxis=dict(range=[0, max(values) * 1.25 if values else 100]))
    return _style(fig, max(300, 34 * len(rows) + 40))


def tournament_phase_bar(rows: list[dict]) -> go.Figure:
    """Run rate by phase for a tournament or league season."""
    phases = [row["phase"] for row in rows]
    rates = [round(float(row.get("run_rate", 0)), 2) for row in rows]
    colors = {"Powerplay": COLORS["blue"], "Middle": COLORS["cyan"], "Death": COLORS["pink"]}
    fig = go.Figure(
        go.Bar(
            x=phases,
            y=rates,
            marker=dict(color=[colors.get(phase, COLORS["cyan"]) for phase in phases], line=dict(width=0)),
            text=[f"{rate:.2f}" for rate in rates],
            textposition="outside",
            textfont=dict(size=11, color=COLORS["muted"]),
            customdata=[
                [row.get("wickets", 0), row.get("boundary_pct", 0), row.get("dot_pct", 0)] for row in rows
            ],
            hovertemplate=(
                "%{x}<br>Run rate <b>%{y:.2f}</b><br>Wickets %{customdata[0]}"
                "<br>Boundary %{customdata[1]:.1f}%<br>Dots %{customdata[2]:.1f}%<extra></extra>"
            ),
        )
    )
    fig.update_layout(bargap=0.45, yaxis=dict(range=[0, max(rates) * 1.3 if rates else 10]))
    return _style(fig, 300)


def tournament_venue_bar(rows: list[dict], limit: int = 10) -> go.Figure:
    """Average first-innings score by venue."""
    selected = rows[:limit]
    ordered = list(reversed(selected))
    names = [_short_venue(row["venue"]) for row in ordered]
    full_names = [row["venue"] for row in ordered]
    values = [float(row.get("avg_first") or 0) for row in ordered]
    fig = go.Figure(
        go.Bar(
            x=values,
            y=names,
            orientation="h",
            marker=dict(
                color=values,
                colorscale=[[0, COLORS["blue"]], [0.55, COLORS["cyan"]], [1, COLORS["lime"]]],
                line=dict(width=0),
            ),
            text=[f"{value:.0f}" for value in values],
            textposition="outside",
            textfont=dict(size=10, color=COLORS["muted"]),
            customdata=full_names,
            hovertemplate="%{customdata}<br>Avg 1st innings <b>%{x:.1f}</b><extra></extra>",
        )
    )
    fig.update_layout(bargap=0.35, xaxis=dict(range=[0, max(values) * 1.18 if values else 200]))
    fig.update_yaxes(automargin=True, tickfont=dict(size=10))
    return _style(fig, max(300, 30 * len(selected) + 60))


def tournament_standings_bar(rows: list[dict], limit: int = 10) -> go.Figure:
    """Win percentage by team, short-name labels."""
    selected = rows[:limit]
    ordered = list(reversed(selected))
    names = [_short_team(row["team"]) for row in ordered]
    values = [float(row.get("win_pct") or 0) for row in ordered]
    fig = go.Figure(
        go.Bar(
            x=values,
            y=names,
            orientation="h",
            marker=dict(
                color=values,
                colorscale=[[0, COLORS["pink"]], [0.55, COLORS["cyan"]], [1, COLORS["lime"]]],
                line=dict(width=0),
            ),
            text=[f"{value:.0f}%" for value in values],
            textposition="outside",
            textfont=dict(size=10, color=COLORS["muted"]),
            hovertemplate="%{y}<br>Win rate <b>%{x:.1f}%</b><extra></extra>",
        )
    )
    fig.update_layout(bargap=0.35, xaxis=dict(range=[0, 118]))
    return _style(fig, max(300, 30 * len(selected) + 60))
