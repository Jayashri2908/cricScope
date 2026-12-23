# CricScope web app (Next.js on Vercel)

The Vercel-native edition of CricScope, live at <https://cricscope.vercel.app>. It is a statically exported Next.js App Router app that runs the full T20 analytics workload in the browser with DuckDB-WASM over Parquet snapshots.

- **Framework:** Next.js 16 (App Router, `output: "export"`), React 19, TypeScript
- **Analytics engine:** `@duckdb/duckdb-wasm` 1.32.0, loaded from local static assets (no CDN)
- **Charts and icons:** Recharts, Phosphor Icons
- **Data source:** [Cricsheet](https://cricsheet.org/) ball-by-ball T20 data, prepared by `pipeline/` into `data/processed/t20.duckdb`

## How it works

1. `web/scripts/export_web_data.py` reads `data/processed/t20.duckdb` and writes Parquet snapshots to `web/public/data/`. It also copies the DuckDB-WASM engine files to `web/public/duckdb/`.
2. `web/lib/db.ts` boots DuckDB-WASM in the browser and registers each Parquet file as a view with the same name as the exported table.
3. `web/lib/data.ts` holds the typed data API. It queries those views and returns snake_case keys with consistent rounding and null handling.
4. Pages are statically exported HTML that load data in the browser. No server or runtime database is required.

Generated assets are not committed:

- `web/public/data/*`
- `web/public/duckdb/*`
- `web/node_modules/`, `web/.next/`, `web/out/`

`.gitignore` inside `web/` already excludes them. Never commit Parquet files, the DuckDB database, or engine binaries.

## Routes

| Route | Page |
| --- | --- |
| `/` | Home: asymmetric hero with animated Field lines backdrop, spotlight card, interactive Delivery lab, global player search palette (Ctrl/Cmd+K), bento of player search, featured players, run leaders, latest results |
| `/player?player=<id>` | Player profile: format splits, Super Over toggle, signal cards (form pulse, milestone watch, phase edge), season and phase charts, recent form, plus Form / Venues / Matchups analytics tabs with insight strips, highlighted best innings, teal rolling-rate area, focal top-ground card, two-tone head-to-head dominance bar and collapsible opponent splits |
| `/leaderboards?metric=<metric>` | Leaderboards: top-3 podium (focal No. 1), complete top 10 sortable table, metric filter, profile launcher |
| `/compare?players=<id,id,id>` | Compare players: side-by-side identity cards, metric deltas table, indexed radar and head to head table |
| `/scorecard?match=<match_id>` | Match scorecard: scoreboard hero with team colour bars, innings pills, batting, bowling, fall-of-wickets cards, partnerships |
| `/teams?team=<team_id>` | Team profile: identity header with initials crest and generated team accent, record bar and win rate, top batters, top wicket takers, recent results |
| `/tournament?tournament=<key>` | Tournament report: phase bento (champion, final, teams, matches), overview, teams, venues, matches timeline + table, Power BI tab |
| `/about` | About and data: coverage, metric definitions, caveats |

## Setup

Prerequisites:

- Python environment at the repo root with dependencies installed (`.venv`)
- Node.js 20 or newer
- A built database at `data/processed/t20.duckdb` (run the `pipeline/` commands in the root README if missing)

Run from the repository root unless noted.

```powershell
# 1. Install web dependencies
cd web
npm install
cd ..

# 2. Export Parquet snapshots and DuckDB-WASM assets
.\.venv\Scripts\python.exe web\scripts\export_web_data.py
```

The export produces 20 Parquet files plus `meta.json` in `web/public/data/` and copies `duckdb-eh.wasm` and `duckdb-browser-eh.worker.js` into `web/public/duckdb/`. The pre-aggregated snapshots `fact_wicket`, `v_match_partnerships`, `agg_match_phase` and `agg_matchup` keep scorecards, partnerships, tournament phases and batter-vs-bowler matchups fast without shipping the 1.44M-row delivery table.

## Local development

```powershell
cd web
npm run typecheck
npm run dev
```

Open `http://localhost:3000`. The first page load downloads the DuckDB-WASM runtime and Parquet snapshots, then queries run in the browser.

To test the static export exactly as deployed:

```powershell
cd web
npm run build
npx serve out
```

`npm run build` writes the static site to `web/out/`.

## Deployment on Vercel

Static assets in `web/public/data/` and `web/public/duckdb/` are generated locally, so deploy from a machine that has run the export step. Git-based Vercel builds do not have the DuckDB database and will ship an empty dataset, so the Vercel project's Ignore Command is set to `exit 0`: pushes to GitHub do not create deployments, and production updates always come from the CLI command below run in `web/`.

```powershell
cd web
vercel --prod --yes
```

Recommended project settings if linking manually:

- Root directory: `web`
- Framework preset: Next.js
- Build command: `npm run build`
- Output directory: `out`

Optional environment variable:

- `NEXT_PUBLIC_PBI_EMBED_URL`: published Power BI report embed URL for the Tournament Report Power BI tab. When unset, the tab shows the documented native fallback.

Because the export runs client-side, there is no database token or secret on Vercel. The repository can stay private.

## Updating data

When `data/processed/t20.duckdb` is rebuilt, rerun the export and deploy again:

```powershell
.\.venv\Scripts\python.exe web\scripts\export_web_data.py
cd web
vercel --prod --yes
```

The `meta.json` counts shown on the Home and About pages come from this export.

## Verification

- `npm run typecheck` checks the TypeScript data layer and pages.
- `npm run build` verifies the static export.

## Accessibility and motion

- Motion uses shared duration and easing tokens; transitions and chart animations collapse under `prefers-reduced-motion` (global CSS plus Recharts `isAnimationActive={!reduced}`).
- Every Recharts chart enables `accessibilityLayer`, so keyboard users can focus the chart and step through data points with the arrow keys to read the same tooltip shown on hover.
- The mobile nav menu is a focus-trapped dialog (`role="dialog"`, `aria-modal="true"`): focus moves to the first link, Tab cycles the toggle and links, Escape closes and returns focus to the toggle, and scroll lock is restored.
- Loading skeletons are polite live regions with visually hidden status text, and the shared `Tabs` component supports Arrow, Home and End keys plus a live announcement of the active section.
- Palette text tokens meet WCAG AA contrast; `--text-3` is `#879a92`, keeping faint text at least 4.56:1 on `--surface-4`.
- The home Delivery lab draws a canvas scene on an `aria-hidden` canvas with a real `Bowl a delivery` button; wickets are announced through a polite live region, and `prefers-reduced-motion` replaces autoplay, shake and callout animation with a static scene and instant tally updates. Animation runs on demand only while the panel is in view, redraws through `ResizeObserver` and adds no dependencies or raster assets.
- The home hero Field lines backdrop is a decorative Canvas 2D layer (`aria-hidden`, `pointer-events: none`) that draws in over four seconds and then rotates slowly only while visible; it redraws at up to 2× DPR through `ResizeObserver`, pauses offscreen or in hidden tabs, renders a single static field under `prefers-reduced-motion` and adds no dependencies or raster assets.

## Notes

- Career views are regulation-only by default. The player profile can include Super Over stats with the on-page toggle, matching the `*_with_super_over` views.
- Ties (`outcome_type = 'tie'`) are counted as decided results, separate from no results.
