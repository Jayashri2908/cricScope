<p align="center">
  <img src="docs/assets/banner.svg" alt="CricScope — T20 Player Intelligence" width="100%">
</p>

<p align="center">
  <a href="https://cricscope.vercel.app"><img src="https://img.shields.io/badge/LIVE_DEMO-cricscope.vercel.app-1f6bff?style=flat-square&labelColor=0d1017" alt="Live demo"></a>
  <img src="https://img.shields.io/badge/Next.js-16-0d1017?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 16">
  <img src="https://img.shields.io/badge/React-19-0d1017?style=flat-square&logo=react&logoColor=61dafb" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-5.9-0d1017?style=flat-square&logo=typescript&logoColor=3178c6" alt="TypeScript">
  <img src="https://img.shields.io/badge/DuckDB-WASM-facc15?style=flat-square&labelColor=0d1017&logo=duckdb&logoColor=fff000" alt="DuckDB-WASM">
  <img src="https://img.shields.io/badge/Python-3.13-0d1017?style=flat-square&logo=python&logoColor=ffd43b" alt="Python 3.13">
  <img src="https://img.shields.io/badge/Deploy-Vercel-0d1017?style=flat-square&logo=vercel&logoColor=white" alt="Vercel">
</p>

<p align="center">
  <b>Every innings. Every phase. One profile.</b><br>
  Ball-by-ball T20 analytics for men's internationals, the IPL, BBL, CPL, SA20 and ILT20 —
  computed live in your browser from 1.44 million deliveries.
</p>

<p align="center">
  <a href="https://cricscope.vercel.app"><b>🚀 Open the app</b></a> &nbsp;·&nbsp;
  <a href="#architecture"><b>Architecture</b></a> &nbsp;·&nbsp;
  <a href="#quick-start"><b>Quick start</b></a> &nbsp;·&nbsp;
  <a href="docs/validation_report.md"><b>Validation</b></a> &nbsp;·&nbsp;
  <a href="docs/deployment.md"><b>Deployment</b></a>
</p>

---

## ✨ What is CricScope?

CricScope answers the questions a T20 analyst actually asks — across **6,293 matches** and **6 competitions**, not just one tournament:

- How good is a player across **all T20s**, not just the IPL or one World Cup?
- How does a batter perform in the **powerplay, middle overs and death overs**?
- Which bowlers are elite at each phase of an innings?
- How does a player compare with another player — or against every opponent they've faced?
- What do a **venue**, a **team** or a **tournament** look like across seasons?

The pipeline downloads Cricsheet ball-by-ball JSON, parses every delivery, validates the results against known scorecards and builds a DuckDB star schema. The web app then ships **Parquet snapshots** and runs the whole analytics workload **client-side with DuckDB-WASM** — no database server, no database token. The only server code is one small, cached `/api/live` proxy that powers the live-score strip from CricketData.org.

---

## 📸 Product tour

<p align="center">
  <a href="https://cricscope.vercel.app"><img src="docs/assets/home.png" alt="CricScope home page with the looping match-vignette hero and scoreboard" width="100%"></a>
  <br>
  <sub><b>Home</b> — a looping match vignette with a live scoreboard, a latest-now carousel, quick player search, featured profiles, run leaders and latest results.</sub>
</p>

<table>
  <tr>
    <td width="50%">
      <img src="docs/assets/player.png" alt="Virat Kohli player profile with an animated batting hero stage over his licensed portrait">
      <br>
      <sub><b>Player Profile</b> — an animated role-specific hero over a licensed portrait or generated crest, signal cards, phase radar, season charts, rolling form, venues and matchups, with a Super Over toggle.</sub>
    </td>
    <td width="50%">
      <img src="docs/assets/leaderboards.png" alt="CricScope leaderboards">
      <br>
      <sub><b>Leaderboards</b> — a top-3 podium and the complete sortable top 10 across runs, average, strike rate and wickets.</sub>
    </td>
  </tr>
</table>

### Routes

| Route | What you get |
|---|---|
| [`/`](https://cricscope.vercel.app/) | Hero with a looping canvas match vignette and live scoreboard, **live scores** strip (matches in progress, padded with recent results, auto-refresh), **Latest now** carousel (newest result, top innings, best spell and busiest competition in the latest 30-day window), global player search (`Ctrl`/`Cmd` + `K`), bento of player search, featured profiles, run leaders and latest results |
| [`/player?player=<id>`](https://cricscope.vercel.app/player?player=ba607b88) | Animated hero stage (licensed portrait on a role-specific batter, bowler or all-rounder motion layer, or a generated crest), format splits, Super Over toggle, signal cards (form meter, milestone watch, phase edge), season and phase charts, recent form — plus **Form / Venues / Matchups** tabs with rolling-rate curves, ground splits, head-to-head dominance and collapsible opponent splits |
| [`/leaderboards?metric=<metric>`](https://cricscope.vercel.app/leaderboards) | Top-3 podium with a focal No. 1 card and a complete sortable top 10 table; switch between runs, average, strike rate and wickets |
| `/compare?players=<id,id,id>` | Side-by-side identity cards, metric deltas table, indexed radar and head-to-head table |
| `/scorecard?match=<match_id>` | Live scores strip plus the match centre: scoreboard hero with team colour bars, innings pills, batting and bowling cards, fall-of-wickets and partnerships |
| `/teams?team=<team_id>` | Team crest, record bar and win rate, top batters, top wicket-takers and recent results |
| `/tournament?tournament=<key>` | Nine tournament presets across **Overview, Teams, Venues, Matches** and an optional Power BI tab |
| `/about` | Coverage, metric definitions and data caveats |

### Highlights

- 🏏 **Six competitions** — men's T20Is, IPL, BBL, CPL, SA20 and ILT20.
- ⏱️ **Phase intelligence** — Powerplay (overs 1–6), Middle (7–15) and Death (16–20) splits for batters and bowlers.
- ⚡ **Zero-server analytics** — DuckDB-WASM boots locally and queries Parquet snapshots in the browser.
- 🟠 **Live scores** — matches in progress from CricketData.org, T20s listed first, refreshed through one cached route with quota-aware polling (60s → 30min) and a "show all live" toggle; kept separate from the Cricsheet career record until a match lands in the snapshot.
- 🆕 **Latest now** — an accessible home carousel with the newest result, top innings, best spell and busiest competition in the 30 days leading up to the latest match; arrows, dots, swipe, arrow keys and pause/play, with auto-rotation stopped by hover, focus or `prefers-reduced-motion`.
- 🔁 **Regulation by default** — career views exclude Super Overs; flip the toggle (or use the `*_with_super_over` views) to include them.
- 🎯 **Context-aware profiles** — rolling form curves, venue splits and batter-vs-bowler matchups on every player.
- 📊 **Power BI companion** - a versioned PBIP report and semantic model built from the same DuckDB marts.
- 🎬 **Motion with restraint** — a looping match vignette on the home hero (run-up, bat swing, fours, sixes, bowled, live scoreboard), role-specific hero motion for batters, bowlers and all-rounders, and a themed cricket loader while DuckDB-WASM boots. Pure CSS, SVG and Canvas 2D — no animation library; pauses offscreen or in hidden tabs and collapses to a still frame under `prefers-reduced-motion`.
- 🖼️ **A hero for every player** — 174 top-register players carry openly licensed Wikimedia Commons portraits with visible credit and licence links; every other Cricsheet player gets a generated animated CricScope crest, so no profile is a blank box and no photo is invented.
- **Two appearances** - **India Blue v2** (default dark) and **Warm Paper** (light) share one royal-blue brand; flip themes with the sun / moon button in the nav, remembered per browser.

---

## 📊 Coverage at a glance

<p align="center">
  <img src="https://img.shields.io/badge/6,293-matches-5fd4ff?style=for-the-badge&labelColor=0d1017" alt="6,293 matches">
  <img src="https://img.shields.io/badge/1.44M-deliveries-facc15?style=for-the-badge&labelColor=0d1017" alt="1.44M deliveries">
  <img src="https://img.shields.io/badge/19,033-players-f472b6?style=for-the-badge&labelColor=0d1017" alt="19,033 players">
  <img src="https://img.shields.io/badge/6-competitions-f4f7fc?style=for-the-badge&labelColor=0d1017" alt="6 competitions">
</p>

| Snapshot metric | Value |
|---|---:|
| Matches | 6,293 |
| Innings | 12,623 |
| Deliveries | 1,440,885 |
| Wicket records | 78,998 |
| Players | 19,033 |
| Teams / venues | 159 / 242 |
| Parser checks | 19 / 19 ✅ |
| Aggregate checks | 48 / 48 ✅ |
| Power BI marts | 29 Parquet files |

> **Snapshot date:** 2026-12-07 · Source: [Cricsheet](https://cricsheet.org/). Cricsheet withholds some matches at the request of rights holders (388 at snapshot time), so counts describe **available Cricsheet matches**, not official career totals. See [Data & validation](#-data--validation).

---

## 🏗️ Architecture

<p align="center">
  <img src="docs/assets/architecture.svg" alt="CricScope system architecture: Cricsheet → Python pipeline → DuckDB + Parquet → Next.js web app and Power BI companion" width="100%">
</p>

The pipeline turns raw ball-by-ball JSON into a DuckDB star schema and Parquet marts. The same marts feed two consumers: a statically prerendered Next.js app that queries Parquet **in the browser** via DuckDB-WASM, and a Power BI companion report. A single Next.js route handler (`/api/live`) proxies live scores from CricketData.org; it never touches the career analytics.

### Pipeline flow

```mermaid
flowchart LR
    A["Cricsheet<br/>6 competitions + people.csv"] --> B["01 · download<br/>verify ZIPs, extract JSON"]
    B --> C["02 · parse<br/>JSON → fact & dim Parquet"]
    C --> D["03 · validate<br/>19 scorecard &amp; invariant checks"]
    D --> E["04 · aggregate<br/>views, DuckDB, marts"]
    E --> F[("t20.duckdb")]
    E --> G["29 Power BI marts"]
    E --> H["web export<br/>20 Parquet snapshots"]
    H --> I["DuckDB-WASM<br/>in the browser"]
    G --> J["Power BI companion<br/>PBIP report"]

    classDef source fill:#0d1017,stroke:#4d9fff,color:#f4f7fc;
    classDef store fill:#0d1017,stroke:#facc15,color:#f4f7fc;
    classDef consumer fill:#0d1017,stroke:#5fd4ff,color:#f4f7fc;
    class A source;
    class F,G,H store;
    class I,J consumer;
```

### A page load, end to end

```mermaid
sequenceDiagram
    autonumber
    participant U as Browser
    participant A as Next.js static pages
    participant D as DuckDB-WASM
    participant P as Parquet snapshots
    U->>A: GET /player?player=ba607b88
    A-->>U: Pre-rendered HTML + JS
    U->>D: Boot WASM runtime
    U->>D: SQL query on registered view
    D->>P: Range requests to /data/*.parquet
    P-->>D: Columnar data
    D-->>U: Result rows → charts and tables
```

Career analytics never touch a server: every page is prerendered HTML that loads the DuckDB-WASM engine and registers each Parquet snapshot as a view with the same name as the exported table. `web/lib/data.ts` is the typed data API; `web/lib/db.ts` manages the engine. The one exception is the live-score strip, which calls `GET /api/live` — a cached proxy that holds `CRICKETDATA_API_KEY` server-side and polls the provider only as often as the free daily quota allows.

### Data model

- **Facts** — `fact_match`, `fact_innings`, `fact_delivery`, `fact_wicket`, `fact_batting_innings`, `fact_bowling_innings`, `fact_player_match`, `fact_team_match`, `fact_phase_batting`, `fact_phase_bowling`.
- **Dimensions** — `dim_player`, `dim_team`, `dim_league`, `dim_season`, `dim_venue`, `dim_date`, `dim_phase`, `dim_dismissal`.
- **Serving views** — `v_player_career*`, `v_player_dismissals`, `v_player_phase_*`, `v_match_summary`, `v_team_summary`, `v_batting_innings`, `v_bowling_innings`, `v_leaderboard_batting`, `v_leaderboard_bowling`.
- **Web snapshots** — 20 Parquet files in `web/public/data/`, including pre-aggregated `fact_wicket`, `v_match_partnerships`, `agg_match_phase` and `agg_matchup` so scorecards, partnerships, tournament phases and matchups stay fast without shipping the 1.44M-row delivery table.

---

## 🧰 Tech stack

| Layer | Choice |
|---|---|
| **Pipeline** | Python 3.13, requests, pandas, PyArrow, DuckDB |
| **Storage** | DuckDB + Parquet |
| **Web app** | Next.js 16 (App Router, prerendered pages + one `/api/live` route handler), React 19, TypeScript, DuckDB-WASM 1.32, Recharts, Phosphor Icons, CSS/SVG/Canvas 2D motion (no animation library) |
| **BI companion** | Power BI PBIP — 4 report pages, 10-table semantic model, 36 DAX measures |
| **Tests** | pytest, ruff, `tsc --noEmit`, Next.js production build, GitHub Actions |
| **Deployment** | Vercel (Next.js app in `web/`; env var `CRICKETDATA_API_KEY` for live scores) |

---

## 🚀 Quick start

**Prerequisites:** Python 3.13, Node.js 20+.

### 1 · Build the data layer

```bash
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\Activate.ps1
pip install -r requirements.txt

python -m pipeline.download        # Cricsheet ZIPs → data/raw/
python -m pipeline.parse           # ball-by-ball JSON → Parquet facts
python -m pipeline.validate        # 19 scorecard & invariant checks
python -m pipeline.aggregate       # DuckDB star schema + views + marts
python -m pipeline.validate_aggregate  # 48 aggregate checks
```

> If Cricsheet serves its anti-bot page, download the six competition ZIPs (`t20s_male_json.zip`, `ipl_json.zip`, `bbl_json.zip`, `cpl_json.zip`, `sat_json.zip`, `ilt_json.zip`) and `people.csv` manually into `data/raw/incoming/`, then re-run `python -m pipeline.download`. See [`pipeline/README.md`](pipeline/README.md) for the exact URLs.

### 2 · Run the web app

```bash
python web/scripts/export_web_data.py   # Parquet snapshots + DuckDB-WASM assets → web/public/
cd web
npm install
npm run dev
```

Open <http://localhost:3000>. The first load pulls the DuckDB-WASM runtime and Parquet snapshots; queries then run locally in your browser.

### 3 · Verify

```bash
python -m pytest -q
python -m ruff check pipeline tests web/scripts

cd web
npm run typecheck
npm run build
```

Generated data (`data/raw/`, `data/interim/`, `data/processed/`, `web/public/data/`, `web/public/duckdb/`, `powerbi/marts/`, `powerbi/csv/`) is gitignored and rebuilt by the pipeline and export script.

---

## 📦 Repository layout

```text
t20-player-intelligence/
├── pipeline/                 # download → parse → validate → aggregate
│   ├── download.py           # Cricsheet downloader + ZIP verification
│   ├── parse.py              # ball-by-ball JSON → fact/dim Parquet
│   ├── validate.py           # 19 scorecard & structural checks
│   ├── aggregate.py          # DuckDB star schema, views, 29 marts
│   └── validate_aggregate.py # 48 aggregate checks
├── data/                     # raw, interim, processed, enrichment (gitignored)
├── web/                      # Next.js 16 app (prerendered pages + /api/live route)
│   ├── app/                  # routes: /, /player, /leaderboards, /compare,
│   │   ├── api/live/         #         /scorecard, /teams, /tournament, /about
│   │                         #         + cached live-score proxy (CricketData.org)
│   ├── components/           # shared UI + page components (CricketLoader, PlayerHeroStage,
│   │                         #         PlayerRoleMotion, home FieldLines match vignette, LiveScores)
│   ├── lib/                  # DuckDB-WASM engine, typed data API, constants, player-media credits, live feed normaliser
│   ├── scripts/              # export_web_data.py
│   └── public/               # generated Parquet + WASM (gitignored); /players licensed cutouts
├── powerbi/                  # CricScope.pbip, 4-page report, 10-table model
├── tests/                    # parser, scoring rules, reconciliation, views
├── docs/                     # plan, data dictionary, validation, deployment
│   ├── assets/               # README banner, architecture SVG, screenshots
│   └── mockups/              # interactive design previews
├── .github/workflows/ci.yml  # ruff + pytest on push and pull request
├── legacy/2024/              # original PBIX, CSV and images (reference only)
├── requirements.txt
└── README.md
```

---

## 🗄️ Data & validation

All career and match-centre data comes from **Cricsheet** ball-by-ball JSON under its open licence.
**Required attribution: "Data provided by Cricsheet."** No scraping of Cricbuzz or ESPNcricinfo, and no copyrighted logos. The live-score strip is the one exception to the Cricsheet-only rule: it reads current matches from the CricketData.org API (via the cached `/api/live` proxy) and is labelled as such, with team crests loaded from the provider and hidden cleanly if unavailable. Live scores never feed career statistics — those update only when the next Cricsheet snapshot is built.

Player portraits are not scraped either. 174 top-register players have openly licensed Wikimedia Commons photos, cut out from their backgrounds and committed as transparent WebP files under `web/public/players/`. Every portrait keeps its author credit, licence and source link beneath the hero stage, and the manifest in `web/lib/player-media.ts` records them (CC BY, CC BY-SA, CC0, public domain and GODL-India). Players without a suitable photo — the vast majority of the 19,000+ register — get a generated CricScope crest built from their initials and shirt number, so no photo is borrowed without a recorded licence or invented.

The parser is tested against known scorecards and every match reconciles at delivery, innings and match level:

| Check | Result |
|---|---|
| 2024 T20 World Cup final — India 176/7 v South Africa 169/8 | ✅ exact |
| 2026 T20 World Cup final — India 255/5 v New Zealand 159 all out | ✅ exact |
| IPL 2025 final — RCB 190/9 v Punjab Kings 184/7 | ✅ exact |
| 2019 England v New Zealand Super Over | ✅ exact |
| 2026 World Cup leaders (Farhan 383 runs; Bumrah & Varun 14 wickets) | ✅ exact |
| Duplicate IDs, orphan keys, runs/balls reconciliation | ✅ 0 failures |

**Handled correctly:** wides and no-balls as illegal deliveries, byes/leg-byes not charged to bowlers, penalty runs kept separate, Super Over innings flagged and excluded from career views by default, DLS and tie outcomes, awarded matches, retired hurt, multi-fielder run-outs, caught-and-bowled credit and split seasons (`2025/26` ends 2026).

**Known coverage gaps:** Cricsheet withholds some matches, including 166 men's T20Is and matches involving Afghanistan. The 2024 World Cup has 44 of 55 matches in the snapshot (so Rahmanullah Gurbaz is absent from that leaderboard); the 2026 World Cup's 49 matches and leaders are fully present. The app labels counts as covered Cricsheet matches.

📖 Full detail: [`docs/validation_report.md`](docs/validation_report.md) · [`docs/data_sources.md`](docs/data_sources.md) · [`docs/data_dictionary.md`](docs/data_dictionary.md)

---

## 📈 Power BI companion

The `powerbi/` folder ships a versioned **PBIP project** built on the same pipeline marts:

- **4 report pages** — Overview, Teams, Venues, Matches — on the custom `CricScopeDark` theme.
- **10-table semantic model** with **36 DAX measures** and a documented star schema.
- **29 Parquet marts** generated by `pipeline.aggregate`; `python -m pipeline.aggregate --powerbi-csv` refreshes the 10 model CSV tables.

The web app also includes a native **Tournament Report** with nine presets, so the experience works without a Power BI tenant. Set `NEXT_PUBLIC_PBI_EMBED_URL` to embed a published report in the Power BI tab.

See [`powerbi/README.md`](powerbi/README.md) and [`powerbi/model.md`](powerbi/model.md) for the model as built.

---

## ☁️ Deployment

Live at **[cricscope.vercel.app](https://cricscope.vercel.app)**.

`web/` is a Next.js app whose pages are statically prerendered; only `/api/live` runs on demand. Because the Parquet snapshots and WASM assets are generated locally and gitignored, the Vercel project's Ignore Command is set to `exit 0` — **pushes to GitHub do not create deployments**. Production updates come from the CLI:

```bash
# from the repo root, with .venv and the DuckDB database available
python web/scripts/export_web_data.py

cd web
npm run typecheck
vercel --prod --yes
```

Set one Vercel environment variable before deploying: `CRICKETDATA_API_KEY` (free key from [cricketdata.org](https://cricketdata.org); 100 hits/day). Without it, pages still work and the live strip shows a quiet unavailable state. No database secrets or tokens are needed. See [`docs/deployment.md`](docs/deployment.md) and [`web/README.md`](web/README.md) for details.

---

## 🎨 Design direction

**India Blue v2 (default dark)** pairs a near-black ink canvas and neutral charcoal surfaces with royal jersey blue for fills, azure for text and icons, saffron warmth and gold for wins. A **Warm Paper** light theme swaps in an alabaster canvas, espresso ink and deeper data inks tuned for contrast on paper - same brand, one toggle away. Geist type with Geist Mono numerals, phase radar and percentile visuals carry into the Power BI companion, whose `CricScopeDark` theme matches the web app.

Accessibility and motion are part of the build: WCAG AA text tokens, keyboard-accessible Recharts layers, a focus-trapped mobile nav dialog, polite live-region loading states, and `prefers-reduced-motion` collapse across CSS, SVG, charts and canvas. Motion is dependency-free — CSS keyframes, inline SVG and one Canvas 2D loop, no animation library:

- **Home match vignette** — the hero's right-hand column plays a looping top-down over on canvas: run-up, bounce on a good length, bat swing, then 0, 1, 4, W, 6, 1 with a ticking `Match moment` scoreboard pill. A four flashes the rope cyan, a six bursts gold, a wicket breaks the stumps and sends the bails flying, and a single swaps the runners' ends. A fine pointer tilts the field slightly; offscreen or hidden tabs pause the single `requestAnimationFrame` loop, and reduced motion shows one composed still frame. The over is illustrative, not a real match — Cricsheet has no shot coordinates, so no wagon wheel or shot map is invented.
- **Role-specific player heroes** — every profile layers a batter rhythm (crease pulse, bat swing, delivery and boundary traces), a bowler rhythm (run-up dashes, stumps and bails, release ripple, spinning seam ball), or for all-rounders an alternation of both, over the licensed portrait or generated crest.
- **Cricket loader** — while DuckDB-WASM initialises and the player profile is being fetched, a themed SVG pitch draws in, the ball comes down the pitch, the bat swings, and status lines and a progress bar track the wait. It follows the active theme, collapses to a still pose under reduced motion, and carries polite live-region labels for assistive tech.

Explore the five design options and interactive previews in [`docs/design-options.md`](docs/design-options.md) and [`docs/mockups/`](docs/mockups/).

---

## 🗺️ Roadmap

| Phase | Deliverable | Status |
|---|---|---|
| 0 | Project scaffold, git, plan, design options | ✅ |
| 1 | Cricsheet download pipeline | ✅ |
| 2 | Ball-by-ball parser + scoring tests | ✅ |
| 3 | Aggregations, dimensions, DuckDB + Power BI marts | ✅ |
| 4 | Web app MVP: home, player profile, leaderboards | ✅ |
| 5 | Compare players, scorecards, teams, polish | ✅ |
| 6 | Power BI companion report + embedding | 🟡 PBIP built; publish-to-web embed pending |
| 7 | BBL, CPL, SA20 and ILT20 (PSL excluded by request) | ✅ |
| 8 | Advanced analytics | ⬜ Optional |
| 9 | Deployment and portfolio packaging | ✅ Live on Vercel |
| 10 | Motion and player identity: match-vignette hero, role-specific player motion, cricket loader, licensed portrait heroes | ✅ |

Full plan: [`docs/plan.md`](docs/plan.md).

---

## 📄 Licence & attribution

- **Data:** [Cricsheet](https://cricsheet.org/) open data — *"Data provided by Cricsheet."*
- **Player portraits:** openly licensed Wikimedia Commons files (CC BY 2.0/3.0/4.0, CC BY-SA 2.0/3.0/4.0, CC0, public domain, GODL-India). Per-file author, licence and source URL are listed in [`web/lib/player-media.ts`](web/lib/player-media.ts) and linked beneath each portrait. Players without a licensed photo use the generated CricScope crest.
- **Code licence:** to be added.
- **Legacy files:** the original 2024 PBIX, CSV and images live in [`legacy/2024/`](legacy/2024/) as reference material, not production data.
- **Exclusions:** the Pakistan Super League is intentionally excluded; no PSL data is downloaded, parsed or displayed.

<p align="center">
  <sub>Built with ☕, DuckDB and a lot of cricket.</sub>
</p>
