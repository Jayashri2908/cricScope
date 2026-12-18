# CricScope - Build Plan and Architecture

> **Status:** Built and deployed. Phases 0-7 and 9 complete; the Phase 6 Power BI publish-to-web embed is pending.
> **Last updated:** 2026-12-17

CricScope is a portfolio-ready T20 player analytics product built on open ball-by-ball
data, with a native tournament report and a Power BI companion report.

## 0. Decisions locked

| Area | Decision |
|---|---|
| Data | Cricsheet ball-by-ball JSON: men's T20Is + IPL, BBL, CPL, SA20, ILT20 |
| Excluded | Pakistan Super League (PSL); no scraping; no copyrighted logos or photos |
| Storage | DuckDB + Parquet; raw data, database and Parquet extracts are gitignored |
| App | Next.js 16 static export in `web/`, React 19, TypeScript, DuckDB-WASM in the browser, Recharts |
| BI companion | 4-page `CricScope.pbip` report + 10-table semantic model with 36 DAX measures in `powerbi/` |
| Deployment | Vercel at <https://cricscope.vercel.app>; Parquet snapshots generated locally before deploy |
| Design | Option C - Modern Sports Analytics: dark canvas, glass surfaces, cyan/lime accents, Geist type |

## 1. Product goals

- Answer whole-career questions across T20s, not just a single tournament.
- Show phase performance (Powerplay, Middle, Death) and role context.
- Compare players on indexed metrics and open ball-by-ball scorecards.
- Give teams, venues and tournaments the same rigorous treatment.
- Keep every number traceable to the pipeline and its validation checks.

## 2. Architecture

```
Cricsheet ZIPs (all men's T20Is, IPL, BBL, CPL, SA20, ILT20, people.csv)
        |
        v
pipeline/download.py        idempotent downloads, checksums
        |
        v
pipeline/parse.py           JSON -> DataFrames -> Parquet
        |
        v
pipeline/aggregate.py       innings/match/phase facts + DuckDB views + marts
        |
        v
pipeline/validate.py        reconciliation + data-quality report
pipeline/validate_aggregate.py  aggregate and invariant checks
        |
        v
data/processed/t20.duckdb
        |
        +--> web/scripts/export_web_data.py --> web/public/data/*.parquet
        |                                        web/public/duckdb/* (DuckDB-WASM)
        |                                             |
        |                                             v
        |                                  web/ Next.js static export (Vercel)
        |
        +--> powerbi/marts/*.parquet + powerbi/csv/*.csv (Power BI companion)
```

### Why DuckDB

- Handles millions of rows on a laptop and keeps SQL views readable.
- Zero-server, single-file, easy to validate and back up.
- Parquet snapshots exported from DuckDB load directly into DuckDB-WASM in the browser.
- Power BI marts are exported from the same model, so both frontends share logic.

### Performance strategy

- Keep `fact_delivery` for validation and advanced analysis; profile pages query aggregates.
- Pre-compute `fact_wicket`, `v_match_partnerships`, `agg_match_phase` and `agg_matchup` in the web export.
- Batch player summaries and cache lookups in the web data layer.
- Export Parquet snapshots and DuckDB-WASM assets locally; the Vercel CLI uploads them with the static site.

## 3. Data model

### Core dimensions

- `dim_player`, `dim_team`, `dim_season` and the lookup dimensions used by the pipeline.
- `dim_player` includes country, role, batting/bowling style and unique names.

### Facts

- `fact_match` (one row per match), `fact_innings`.
- `fact_player_match`, `fact_batting_innings`, `fact_bowling_innings`.
- `fact_delivery` (one row per ball; kept in the built database).
- `fact_wicket` (per wicket, with cumulative innings state).
- `fact_phase_batting`, `fact_phase_bowling`, `fact_team_match`.

### Views

- `v_match_summary`, `v_batting_innings`, `v_bowling_innings`, `v_team_summary`.
- `v_player_career`, `v_player_career_with_super_over`.
- `v_player_career_by_league`, `v_player_career_by_league_with_super_over`.
- `v_match_partnerships`, `agg_match_phase`, `agg_matchup` (batter-vs-bowler head-to-head from `fact_delivery`).

## 4. Scoring rules and metric definitions

These are implemented once in the pipeline and covered by tests.

### Deliveries

- **Legal ball:** exclude wides and no-balls.
- **Batter ball faced:** include no-balls; exclude wides.
- **Batter runs:** runs off the bat only.
- **Extras:** wides, no-balls, byes, leg-byes, penalty.
- **Bowler runs conceded:** runs off bat + wides + no-balls; exclude byes, leg-byes, penalty.
- **Boundary:** four or six off the bat, respecting `non_boundary` overthrows.
- **Dot ball:** legal delivery with zero total runs (including byes/leg-byes; wides and no-balls are not legal).

### Wickets

- **Bowler credit:** bowled, caught, lbw, stumped, hit wicket, caught and bowled.
- **No bowler credit:** run out, retired hurt, retired out, obstructing the field, handled the ball, timed out.
- **Catch credit:** fielders listed on a caught dismissal; caught-and-bowled credits the bowler.
- **Run-out credit:** fielder(s); no bowler wicket.

### Batting metrics

| Metric | Definition |
|---|---|
| Runs | Sum of runs off the bat |
| Balls faced | Deliveries faced, excluding wides |
| Strike rate | Runs / balls faced x 100 |
| Average | Runs / dismissals (not-outs excluded from denominator) |
| Highest score | Max innings runs; not-out marker preserved |
| 50s / 100s | Innings 50-99 / 100+ |
| Dot-ball % | Dot balls faced / balls faced x 100 |

### Bowling metrics

| Metric | Definition |
|---|---|
| Balls bowled | Legal deliveries |
| Runs conceded | Batter runs + wides + no-balls |
| Wickets | Bowler-credited dismissals |
| Economy | Runs conceded / (balls bowled / 6) |
| Average | Runs conceded / wickets |
| Strike rate | Balls bowled / wickets |
| Best figures | Max wickets, then min runs |
| Maiden | Over with 0 runs conceded by the bowler (byes/leg-byes do not break it; wides/no-balls do); incomplete overs and Super Overs excluded |
| Dot-ball % | Legal deliveries with 0 runs conceded / legal deliveries |

### Match rules

- **Super Over:** stored separately (`is_super_over = true`). Career views are regulation-only by
  default, with opt-in `*_with_super_over` views, the Player Profile toggle and the
  `Include Super Over` web control. Match-level totals count Super Over matches; innings-level
  stats remain regulation-only unless a scorecard or the toggle asks for Super Over rows.
- **Ties:** `outcome_type = 'tie'` is distinct from no result. Ties are labelled `T`, counted in the
  decided/win-% denominator, and shown separately from no results.
- **DLS:** include player stats; flag the result method.
- **No result:** excluded from the decided denominator.
- **Retired hurt:** not out; no dismissal.
- **Absent hurt:** no innings.
- **Player of the Match:** from match info; if multiple, store all and mark the first.
- **Impact player:** handle if present in the data; otherwise ignore and document.

### Phase definitions (T20)

| Phase | Overs |
|---|---|
| Powerplay | 1-6 |
| Middle | 7-15 |
| Death | 16-20 |
| Super Over | separate |

## 5. Repository structure

```
t20-player-intelligence/
├── web/                  # Next.js app deployed on Vercel
│   ├── app/              # routes: /, /player, /leaderboards, /compare, /scorecard, /teams, /tournament, /about
│   ├── components/       # shared UI, charts and page views
│   ├── lib/              # DuckDB-WASM engine, typed data layer, constants, formatters
│   ├── scripts/          # export_web_data.py
│   └── public/           # generated Parquet snapshots + WASM assets (gitignored)
├── pipeline/             # download, parse, aggregate, validate, export
├── data/                 # raw/interim/processed/enrichment (gitignored)
├── powerbi/              # PBIP report, semantic model, generated marts and CSV exports
├── docs/                 # plan, design options, data dictionary, deployment, validation
├── tests/                # unit and reconciliation tests
├── legacy/2024/          # original PBIX, CSV and images
├── requirements.txt
└── README.md
```

## 6. Phase plan

### Phase 0 - Project setup ✅

Repo, venv, requirements, `.gitignore`, plan and design options.

### Phase 1 - Data acquisition ✅

Idempotent Cricsheet downloads for six competitions and the people register, with manual
incoming fallback documented in `pipeline/README.md`.

### Phase 2 - Parser ✅

Ball-by-ball parsing into Parquet with scoring rules and 19/19 validation checks.

### Phase 3 - Aggregation, dimensions, database ✅

DuckDB schema, career/phase/match views, 29 Power BI Parquet marts and 48/48 aggregate checks.

### Phase 4 - Web app MVP ✅

Static Next.js app with Home, Player Profile and Leaderboards reading Parquet snapshots
through DuckDB-WASM, sharing the Option C design system.

### Phase 5 - Full app pages ✅

Compare Players, Match Scorecard, Teams, Tournament Report and About / Data, with deep links,
Super Over toggle and the shared data layer in `web/lib/data.ts`.

### Phase 6 - Power BI companion report ✅ (publish-to-web pending)

4-page PBIP report, 10-table semantic model with 36 DAX measures, CSV export helper and the
Tournament Report Power BI tab (iframe when `NEXT_PUBLIC_PBI_EMBED_URL` is set; native fallback otherwise).

### Phase 7 - Expand competitions ✅

BBL, CPL, SA20 and ILT20 added; PSL excluded by request.

### Phase 8 - Advanced analytics ✅

Player Profile analytics: rolling form curves (runs, strike rate, wickets, economy), venue
splits with city-alias merging, and batter-vs-bowler plus by-opponent matchups. Future work:
projections and saved views.

### Phase 9 - Deployment and portfolio packaging ✅

Static export deployed to Vercel at <https://cricscope.vercel.app>. The Vercel CLI uploads the
generated Parquet snapshots and DuckDB-WASM assets; no database secrets are needed.

## 7. Validation and testing

- `python -m pytest -q`: parser, scoring-rule, reconciliation and view tests.
- `python -m pipeline.validate`: 19/19 structural checks.
- `python -m pipeline.validate_aggregate`: 48/48 aggregate checks.
- `npm run typecheck` and `npm run build` in `web/` for the app.
- Browser checks across all eight routes, deep links, loading/empty/error states, 404 and
  390px mobile layout.

## 8. Deployment

See [`docs/deployment.md`](deployment.md) and [`web/README.md`](../web/README.md).

## 9. Backlog

- Add a code licence.
- Publish the Power BI companion and set `NEXT_PUBLIC_PBI_EMBED_URL`.
- Optional: mobile PWA wrapper, saved comparisons.

## Appendix A - Existing PBIX audit

- **File:** `Cricket World Cup.pbix` (189 KB).
- **Report:** one page, 1280x720.
- **Visuals:** 16 cards, 1 slicer, 2 textboxes, 1 shape.
- **Data:** `ICC Mens T20 Worldcup.csv` - 55 matches, 20 teams, 9 venues, 22 columns.
- **Aggregation:** every card = `Min(column)`; slicer = `Match No.`.
- **Measures:** none.
- **Relationships:** none.
- **Theme:** default `CY24SU06`.
- **Key fixes:** corrected scores, the mislabelled Super 8 match and missing Super Over result (see `legacy/README.md`).

## Appendix B - Useful commands

```powershell
# Setup
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# Pipeline
python -m pipeline.download
python -m pipeline.parse
python -m pipeline.validate
python -m pipeline.aggregate
python -m pipeline.validate_aggregate

# Web export and app
.\.venv\Scripts\python.exe web\scripts\export_web_data.py
cd web
npm install
npm run dev

# Checks
python -m pytest -q
ruff check pipeline tests web/scripts
```
