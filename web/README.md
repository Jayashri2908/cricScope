# CricScope web app (Next.js on Vercel)

The Vercel-native edition of CricScope, live at <https://cricscope.vercel.app>. It is a Next.js App Router app whose pages are statically prerendered and run the full T20 analytics workload in the browser with DuckDB-WASM over Parquet snapshots. The only server code is `app/api/live/route.ts`, a cached proxy for the live-score strip.

- **Framework:** Next.js 16 (App Router, prerendered pages + one dynamic route handler), React 19, TypeScript
- **Analytics engine:** `@duckdb/duckdb-wasm` 1.32.0, loaded from local static assets (no CDN)
- **Charts and icons:** Recharts, Phosphor Icons
- **Data source:** [Cricsheet](https://cricsheet.org/) ball-by-ball T20 data, prepared by `pipeline/` into `data/processed/t20.duckdb`

## How it works

1. `web/scripts/export_web_data.py` reads `data/processed/t20.duckdb` and writes Parquet snapshots to `web/public/data/`. It also copies the DuckDB-WASM engine files to `web/public/duckdb/`.
2. `web/lib/db.ts` boots DuckDB-WASM in the browser and registers each Parquet file as a view with the same name as the exported table.
3. `web/lib/data.ts` holds the typed data API. It queries those views and returns snake_case keys with consistent rounding and null handling.
4. Pages are prerendered HTML that load data in the browser. No runtime database is required.
5. The live-score strip calls `GET /api/live`, which proxies CricketData.org (CricAPI) `currentMatches` with an in-memory + CDN cache and a quota-aware TTL (60s while the free 100 hits/day budget is healthy, stretching to 30 minutes as it runs low). The key stays server-side in `CRICKETDATA_API_KEY`. Live scores never feed career statistics.

Generated assets are not committed:

- `web/public/data/*`
- `web/public/duckdb/*`
- `web/node_modules/`, `web/.next/`, `web/out/`

`.gitignore` inside `web/` already excludes them. Never commit Parquet files, the DuckDB database, or engine binaries.

Committed static assets live alongside them: `web/public/players/*` holds the 174 openly licensed player portrait cutouts (manifest, credits and licences in `web/lib/player-media.ts`), and `web/public/brand/` holds the CricScope mark.

## Routes

| Route | Page |
| --- | --- |
| `/` | Home: asymmetric hero with a looping Canvas match vignette (delivery, bat swing, 0/1/4/W/6 scoreboard), live-score strip (matches in progress, padded with recent results, auto-refresh with pause/resume control, show-all toggle), global player search palette (Ctrl/Cmd+K), bento of player search, featured players, run leaders, latest results |
| `/api/live` | Cached JSON proxy for live scores (CricketData.org); `Cache-Control: s-maxage` tied to the remaining daily quota |
| `/player?player=<id>` | Player profile: animated hero stage (licensed Wikimedia Commons portrait when available, otherwise a generated CricScope crest) with role-specific batter, bowler or all-rounder motion; format splits, Super Over toggle, signal cards (form meter, milestone watch, phase edge), season and phase charts, recent form, plus Form / Venues / Matchups analytics tabs with insight strips, highlighted best innings, azure rolling-rate area, focal top-ground card, two-tone head-to-head dominance bar and collapsible opponent splits |
| `/leaderboards?metric=<metric>` | Leaderboards: top-3 podium (focal No. 1), complete top 10 sortable table, metric filter, profile launcher |
| `/compare?players=<id,id,id>` | Compare players: side-by-side identity cards, metric deltas table, indexed radar and head to head table |
| `/scorecard?match=<match_id>` | Match scorecard: live-score strip, scoreboard hero with team colour bars, innings pills, batting, bowling, fall-of-wickets cards, partnerships |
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

For live scores locally, copy `.env.example` to `.env.local` and set `CRICKETDATA_API_KEY` (free key from <https://cricketdata.org>, 100 hits/day). Without it the strip quietly shows “Live scores are not configured.”

To test the production build exactly as deployed (pages plus `/api/live`):

```powershell
cd web
npm run build
npx next start -p 3000
```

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

Environment variables:

- `CRICKETDATA_API_KEY`: **live scores** (server-side only; free plan 100 hits/day). Without it, pages still work and the live strip shows a quiet unavailable state.
- `NEXT_PUBLIC_PBI_EMBED_URL`: published Power BI report embed URL for the Tournament Report Power BI tab. When unset, the tab shows the documented native fallback.

Because the analytics run client-side, there is no database token or secret on Vercel. The repository can stay private.

## Updating data

When `data/processed/t20.duckdb` is rebuilt, rerun the export and deploy again:

```powershell
.\.venv\Scripts\python.exe web\scripts\export_web_data.py
cd web
vercel --prod --yes
```

The `meta.json` counts shown on the Home and About pages come from this export.

## Verification

- `npm run typecheck` checks the TypeScript data layer, pages and the `/api/live` route.
- `npm run build` verifies the production build (prerendered pages + dynamic `/api/live`).

## Accessibility and motion

- Motion uses shared duration and easing tokens and adds no animation library: every animation is CSS keyframes, inline SVG or one Canvas 2D loop. Transitions, SVG loops, canvas loops and Recharts animations collapse to still frames under `prefers-reduced-motion` (global CSS plus `useReducedMotion` / `isAnimationActive={!reduced}`).
- Every Recharts chart enables `accessibilityLayer`, so keyboard users can focus the chart and step through data points with the arrow keys to read the same tooltip shown on hover.
- The mobile nav menu is a focus-trapped dialog (`role="dialog"`, `aria-modal="true"`): focus moves to the first link, Tab cycles the toggle and links, Escape closes and returns focus to the toggle, and scroll lock is restored.
- Loading states are polite live regions with visually hidden status text. While DuckDB-WASM initialises (`DataGate`, `LocalDataGate`, `States.LoadingState`) and while the player profile query is pending (`PlayerSkeleton`), they render `CricketLoader`: a themed SVG pitch that draws in, a delivery that bounces to a swinging bat, rotating status lines with a progress bar, and a static composed pose under reduced motion. The rotating step line is decorative; the live-region label carries the status for assistive tech. The shared `Tabs` component supports Arrow, Home and End keys plus a live announcement of the active section, and wires each tab to its content with `role="tabpanel"`, `aria-controls` and `aria-labelledby`.
- Hover-only elevation and colour changes are wrapped in `@media (hover: hover) and (pointer: fine)` so touch devices do not keep sticky hover states.
- Design tokens live in `app/globals.css` (India Blue palette). Dark is the default; the warm light theme is applied with `[data-theme="light"]` and darkens the accent tokens so small text keeps WCAG AA contrast. `--text-3` is `#8f9db3` on dark surfaces and `#6b5e4c` on light surfaces; light-theme accents `--saffron` (`#92400e`), `--lime` (`#854d0e`) and `--cyan` (`#155e75`) meet AA on their tinted backgrounds.
- Metadata and captions use a 12px floor via the `--font-size-meta` token; avoid raw 10–11px UI text.
- **Home hero match vignette** (`components/home/field-lines.tsx`): a decorative, `aria-hidden` Canvas 2D visual filling the hero's right-hand column on desktop and stacking below the copy on narrow screens. A looping over plays out each 2.9s beat: bowler run-up with fading trail dots, a delivery that pitches on the good-length marker, a batter bat swing, and outcomes cycling through 0, 1, 4, W, 6, 1 — a fielder collects and a runner swaps ends for singles, a four flashes the rope in cyan, a six bursts gold, and a wicket breaks the stumps with flying bails. A `Match moment` scoreboard pill above the canvas (still `aria-hidden`) ticks the over, runs, wickets and ball chips in sync. It draws once on a single `requestAnimationFrame` loop with IntersectionObserver + `visibilitychange` pausing, caps DPR at 2× via `ResizeObserver`, and renders a composed still frame under `prefers-reduced-motion`. On fine pointers (mouse/pen, not touch) moving over the field adds a light tilt via `--tilt-rx/ry/x/y`; the field takes `pointer-events: auto` with `touch-action: pan-y` so page scrolling is unaffected. The vignette is illustrative only — Cricsheet has no shot coordinates, so nothing on screen is presented as a real match event.
- **Role-specific player hero motion** (`components/pages/player/PlayerHeroStage.tsx`, `PlayerRoleMotion.tsx`): every profile layers a role overlay above the licensed photo or generated crest and below the credit pill. `kind="batting"` gives crease pulses, a swinging bat, incoming delivery and boundary traces and a cyan boundary pulse; `kind="bowling"` gives run-up dashes, stumps and bails, a release ripple and a spinning seam ball; `kind="allrounder"` alternately crossfades the two rhythms every 4.2s. Pointer movement adds the existing light tilt/parallax on fine pointers; the overlay is `pointer-events: none`, and reduced motion shows static poses.
- **Player portraits:** the 174 licensed portrait heroes use open-licence Wikimedia Commons cutouts (transparent WebP in `web/public/players/`) with a visible `Photo: <author> · <licence>` link under the stage; everyone else gets the generated CricScope crest, so every profile has an animated hero without inventing or scraping imagery. Credits and licences are recorded in `web/lib/player-media.ts`.

## Notes

- Career views are regulation-only by default. The player profile can include Super Over stats with the on-page toggle, matching the `*_with_super_over` views.
- Ties (`outcome_type = 'tie'`) are counted as decided results, separate from no results.
