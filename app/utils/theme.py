"""Design tokens, global CSS and Plotly theme for Option C.

Option C — Modern Sports Analytics:
near-black canvas, slate glass surfaces, cyan/lime accents, Space Grotesk
headings, Inter body copy and a dark Plotly template.
"""

from __future__ import annotations

from pathlib import Path

import plotly.graph_objects as go
import plotly.io as pio
import streamlit as st

COLORS = {
    "bg": "#0A0E1A",
    "surface": "#111827",
    "surface_2": "#0F172A",
    "text": "#E5E7EB",
    "muted": "#94A3B8",
    "border": "rgba(255, 255, 255, 0.08)",
    "cyan": "#22D3EE",
    "lime": "#A3E635",
    "pink": "#F472B6",
    "blue": "#38BDF8",
    "danger": "#FB7185",
    "grid": "#1F2937",
}

PLOTLY_CONFIG = {
    "displayModeBar": False,
    "responsive": True,
}

_CSS_FILES = ("theme_base.css", "theme_components.css")


def register_plotly_template() -> None:
    """Register the shared dark Plotly template used by every figure."""
    pio.templates["t20_dark"] = go.layout.Template(
        layout=go.Layout(
            paper_bgcolor="rgba(0,0,0,0)",
            plot_bgcolor="rgba(0,0,0,0)",
            font=dict(
                family="Inter, Segoe UI, system-ui, sans-serif",
                color=COLORS["text"],
                size=12,
            ),
            title=dict(
                font=dict(
                    family="Space Grotesk, Inter, sans-serif",
                    size=15,
                    color=COLORS["text"],
                )
            ),
            colorway=[
                COLORS["cyan"],
                COLORS["lime"],
                COLORS["pink"],
                COLORS["blue"],
                "#94A3B8",
            ],
            xaxis=dict(
                gridcolor=COLORS["grid"],
                zerolinecolor=COLORS["grid"],
                linecolor=COLORS["grid"],
                tickfont=dict(color=COLORS["muted"], size=10),
            ),
            yaxis=dict(
                gridcolor=COLORS["grid"],
                zerolinecolor=COLORS["grid"],
                linecolor=COLORS["grid"],
                tickfont=dict(color=COLORS["muted"], size=10),
            ),
            polar=dict(
                bgcolor="rgba(0,0,0,0)",
                radialaxis=dict(
                    gridcolor=COLORS["grid"],
                    linecolor=COLORS["grid"],
                    tickfont=dict(color=COLORS["muted"], size=9),
                ),
                angularaxis=dict(
                    gridcolor=COLORS["grid"],
                    linecolor=COLORS["grid"],
                    tickfont=dict(color=COLORS["muted"], size=10),
                ),
            ),
            legend=dict(
                font=dict(color=COLORS["muted"], size=10),
                bgcolor="rgba(0,0,0,0)",
            ),
            hoverlabel=dict(
                bgcolor=COLORS["surface"],
                bordercolor=COLORS["cyan"],
                font=dict(color=COLORS["text"], size=11),
            ),
            margin=dict(l=8, r=8, t=18, b=8),
        )
    )
    pio.templates.default = "t20_dark"


def inject_theme() -> None:
    """Register the Plotly template and inject the global stylesheet."""
    register_plotly_template()
    css = "\n".join(
        (Path(__file__).with_name(name)).read_text(encoding="utf-8")
        for name in _CSS_FILES
    )
    st.markdown(f"<style>{css}</style>", unsafe_allow_html=True)
