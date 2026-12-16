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
| `views/0_Home.py` | Home / search / spotlight / leaderboard preview |
| `views/1_Player_Profile.py` | Player profile, KPIs, charts, recent innings |
| `views/2_Leaderboards.py` | Batting and bowling leaderboards |
| `views/3_Compare.py` | Up to three players, indexed radar + head-to-head |
| `views/4_Match_Scorecard.py` | Both innings, cards, fall of wickets, partnerships |
| `views/5_Teams.py` | Team record, top performers, recent results |
| `views/6_Tournament.py` | Tournament report, standings, venues, matches, optional Power BI embed |
| `views/7_About.py` | Data source, methodology, coverage caveats |

> Do not create an `app/pages/` folder. Streamlit auto-detects that name as an old-style multipage app and conflicts with `st.navigation`; page scripts live in `app/views/`.

## Data

The app reads the live DuckDB analytics layer at `data/processed/t20.duckdb` through `utils/data.py`. It covers six competitions (men's T20Is, IPL, BBL, CPL, SA20 and ILT20; PSL is excluded) and queries career, per-league and phase views (`v_player_career`, `v_player_career_by_league`, `v_batting_innings`, `v_bowling_innings`, `fact_phase_batting`, `fact_phase_bowling`), the match summary view and tournament presets, and exposes cached access functions for players, search, splits, leaderboards, teams, matches and tournaments. If the database is missing, it falls back to clearly labelled demo fixtures: illustrative players in `utils/demo_players.py` and `utils/demo_players_more.py`, plus sample matches, teams and a tournament in `utils/demo_fixtures.py` so all eight pages still render.

## Shared modules

- `components/layout.py` — topbar, hero, KPI cards, section headers, footer.
- `components/charts.py` — Plotly builders with the dark theme.
- `utils/theme.py` — design tokens, CSS, Plotly template.
- `utils/data.py` - DuckDB access layer with demo fallback.
- `utils/demo_players.py`, `utils/demo_players_more.py` - illustrative player data for the design build.
- `utils/demo_fixtures.py` - illustrative scorecard, team and tournament fixtures for demo mode.
- `utils/format.py` — number, date, and initials formatting.
- `../.streamlit/config.toml` — Streamlit theme.

## Design gate

The design direction is recorded in `docs/plan.md` and `docs/design-options.md`. Any visual changes should keep the C tokens and chart language consistent.
