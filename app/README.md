# Streamlit App

The app is intentionally empty until the UI design direction is selected.

## Gate

1. Review `docs/design-options.md`.
2. Choose A, B, C, D, or a hybrid.
3. The choice is recorded in `docs/plan.md`.
4. Only then are the theme and pages implemented.

## Planned pages

| Page | Purpose |
|---|---|
| `Home.py` | Search, featured players, tournament snapshot |
| `1_Player_Profile.py` | Career KPIs, phase splits, recent form |
| `2_Leaderboards.py` | Filterable batting/bowling/fielding leaderboards |
| `3_Compare_Players.py` | Radar and side-by-side comparison |
| `4_Match_Scorecard.py` | Full scorecard from ball-by-ball data |
| `5_Teams_Leagues.py` | Team and competition profiles |
| `6_Tournament_Report.py` | Embedded Power BI report |
| `7_About_Data.py` | Methodology, data quality, attribution |

## Shared modules

- `components/` — reusable cards, KPI strips, charts, tables.
- `utils/` — DuckDB connection, cached queries, formatting, deep links.
- `.streamlit/config.toml` — theme (added after the design choice).
