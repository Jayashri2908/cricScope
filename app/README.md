# Streamlit App

The app uses **Option C — Modern Sports Analytics**: dark canvas, glass cards, cyan/lime accents, Space Grotesk headings, phase radars, percentile bars, and a dark Plotly theme.

## Run

```powershell
streamlit run app/Home.py
```

Then open <http://localhost:8501>.

## Current pages

| Page | Status |
|---|---|
| `Home.py` | Entrypoint + navigation |
| `views/0_Home.py` | Home / search / leaderboard preview |
| `views/1_Player_Profile.py` | Player profile, KPIs, charts, recent innings |
| `views/2_Leaderboards.py` | Batting and bowling leaderboards |

> Do not create an `app/pages/` folder. Streamlit auto-detects that name as an old-style multipage app and conflicts with `st.navigation`; page scripts live in `app/views/`.

## Data

The app currently runs on a small, clearly labelled demo dataset in `utils/demo_players.py` and `utils/demo_players_more.py`. `utils/data.py` exposes the same access functions the DuckDB adapter will implement. It checks for `data/processed/t20.duckdb`; once the Cricsheet parser and aggregation phases are complete, those functions can be pointed at DuckDB views without changing the page layout.

## Shared modules

- `components/layout.py` — topbar, hero, KPI cards, section headers, footer.
- `components/charts.py` — Plotly builders with the dark theme.
- `utils/theme.py` — design tokens, CSS, Plotly template.
- `utils/data.py` — player access layer and future DuckDB adapter.
- `utils/demo_players.py`, `utils/demo_players_more.py` — illustrative player data for the design build.
- `utils/format.py` — number, date, and initials formatting.
- `../.streamlit/config.toml` — Streamlit theme.

## Design gate

The design direction is recorded in `docs/plan.md` and `docs/design-options.md`. Any visual changes should keep the C tokens and chart language consistent.
