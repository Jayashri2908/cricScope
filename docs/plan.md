# CricScope — Phase-Wise Build Plan

> **Working title:** CricScope — T20 Player Intelligence
> **Status:** Planning
> **Last updated:** 2026-12-04
> **Owner:** You
> **Goal:** A portfolio-ready, Cricbuzz-style player analytics product built on open ball-by-ball data, with a Power BI tournament report embedded as a second frontend.

---

## 0. Decisions locked

| Decision | Choice |
|---|---|
| Primary data source | **Cricsheet** ball-by-ball (open data, attribution required) |
| MVP competitions | **All men's T20Is + IPL, BBL, CPL, SA20, ILT20** (6,293 matches, ~1.4M deliveries) |
| Pipeline | **Python** (requests, pandas, PyArrow, DuckDB) |
| Frontend | **Streamlit** multipage app + Plotly |
| Storage | **DuckDB** + Parquet |
| Existing Power BI | Upgrade the PBIX, publish to web, **embed as "Tournament Report" tab** |
| Deployment | **Streamlit Community Cloud** (fallback: Render/Railway/Fly.io) |
| Scraping | **No scraping of Cricbuzz/ESPNcricinfo.** Cricsheet only |
| Photos/logos | No copyrighted images. Avatars/initials + flagcdn flags |
| Version control | Git + GitHub; PBIP for Power BI (not binary-only PBIX) |

## 0.1 Working agreement

### Repository

- **Repo root:** `t20-player-intelligence/` (a new folder inside the existing `T20 WC Dashboard` folder).
- The old PBIX/CSV/images are preserved in `legacy/2024/` for reference.
- Remote: add once the GitHub repository is created. Until then, commits are local.

### Git workflow

- **One commit per phase**, at the end of the phase.
- Commit message format: `phase-N: <verb> <what>` — e.g. `phase-0: scaffold project structure`, `phase-1: add Cricsheet download pipeline`.
- **Push after each phase:** `git push origin main` (or `git push -u origin main` on the first push).
- If a phase has multiple logical chunks, use small `type(scope): message` commits, but still push once at the end of the phase.
- Never commit raw data, `.venv`, secrets, or the DuckDB file.
- Tag releases after Phase 5 and Phase 9 (`v0.1-mvp`, `v1.0`).

### UI design gate

- **Selected: Option C — Modern Sports Analytics** (2026-12-04).
- Five options (A, B, B+A, C, D) and interactive previews are documented in `docs/design-options.md` and `docs/mockups/`.
- Apply the direction consistently across Streamlit and Power BI.
- Design tokens: near-black `#0A0E1A`, slate `#111827`, cyan `#22D3EE`, lime `#A3E635`, pink `#F472B6`; Space Grotesk headings, Inter body, mono numerals; glass cards, phase radar, percentile bars, dark Plotly theme.

### What we are NOT doing in the MVP

- Live scores, commentary, news, or rankings feeds.
- All formats (Tests/ODIs). T20 only.
- Every franchise league on day one (BBL/CPL/SA20/ILT20 arrive in Phase 7; PSL is excluded by request).
- Player photos, team logos, or ICC/Cricbuzz branding.
- A custom backend/API — DuckDB + Streamlit is enough.

---

## 1. Vision and goals

### Vision

A single place to explore any T20 player's career the way a cricket fan expects: search a name, see a profile, compare players, and drill into the match that made the stat.

### Portfolio goals

1. Show **data engineering**: downloading, parsing, validating ~1M ball-by-ball records.
2. Show **data modelling**: star schema, correct cricket scoring rules, reusable SQL views.
3. Show **analytics**: career stats, phase splits, opposition/venue splits, comparisons.
4. Show **product thinking**: Cricbuzz-like UX, deep links, filters, performance.
5. Show **BI breadth**: Power BI report embedded alongside a code-first app.

### Success criteria

- Search any men's T20I/IPL player and load a correct profile in under 2 seconds.
- Career stats match Cricbuzz/ESPNcricinfo for 5 spot-checked players.
- Leaderboards, comparison, match scorecard, and team pages all work.
- Power BI Tournament Report is embedded and loads.
- Public URL + GitHub repo + README with screenshots and methodology.
- Tests pass and the validation report has zero unresolved reconciliation errors.

---

## 2. What exists today (audit)

### Current files

| File | What it is |
|---|---|
| `Cricket World Cup.pbix` | One-page Power BI report: 2024 T20 World Cup |
| `ICC Mens T20 Worldcup.csv` | 55 matches, 20 teams, 9 venues, 22 columns |
| `OIP.jpg`, `T20 World Cup trophy.jpg`, `World Cup Wallpaper.jpg` | Decorative images |

### Current report

- One 1280×720 page.
- **16 cards + 1 slicer + 2 textboxes + 1 shape.**
- Broadcast-scorecard layout: team names left/right, scores beneath, winner in the centre, "Won by" below.
- Every card is `Min(column)` filtered by a **Match No.** slicer.
- No DAX measures, no relationships, no dimensions, no time intelligence.

**Verdict:** a good-looking single-match viewer, not an analytics dashboard. It cannot become the player app, but it can become the **Tournament Report** tab after a model rebuild.

### Data issues found (fix in Phase 6)

| # | Issue | Detail |
|---|---|---|
| 1 | Numeric columns stored as text | `"Rain"` in score/margin fields blocks averages and axes |
| 2 | Dates stored as text | `"Saturday,June 1,2024"` — no date table |
| 3 | Match numbers are text ordinals | `"21th"`, `"31th"`; slicer sorts `10th, 11th, … 1st` |
| 4 | `Min()` cards | Wrong/meaningless if slicer is cleared or multi-select |
| 5 | Match 41 stage wrong | South Africa vs USA (19 June) labelled `Group A`; should be **Super 8 Group 2** |
| 6 | Match 11 result wrong | Pakistan vs USA recorded as 160/3, won by 1 run; actual was **tied, won in Super Over by USA (5 runs)** |
| 7 | Impossible bowling figures | Match 9: `17/17`; Match 11: `30/30` — likely `1/17` and `1/30`; verify |
| 8 | Team/column typos | `"United State Of America"`, `"Runs Recieved"` |
| 9 | Ambiguous stage labels | `Group 1/2` should be `Super 8 — Group 1/2` |
| 10 | Flat table | No star schema, no dimensions |
| 11 | Design | Default theme, one page, no nav/mobile/tooltips |
| 12 | Filename | `Cricket World Cup.pbix` contains T20 data |

The 2024 CSV stays in the repo as a **validation sample** and as the source for the existing Power BI page, but Cricsheet becomes the source of truth.

---

## 3. What we are building

### Product surfaces

1. **Streamlit app** — player-first exploration, Cricbuzz-style.
2. **Power BI report** — tournament/team/venue analysis, embedded in the app.
3. **Shared data layer** — one Python pipeline, one DuckDB database, both frontends.

### Core user journeys

- "Search Virat Kohli → see career stats, phase splits, recent innings."
- "Compare Bumrah vs Rashid Khan → radar + table."
- "Who has the most IPL sixes? Filter by season."
- "Open the 2024 final scorecard → full batting/bowling cards."
- "Open the Tournament Report tab → Power BI overview."

---

## 4. Architecture

```
Cricsheet ZIPs
(all men's T20Is, IPL, people.csv)
        │
        ▼
pipeline/download.py        idempotent downloads, checksums
        │
        ▼
pipeline/parse.py           JSON → DataFrames → Parquet
        │
        ▼
pipeline/aggregate.py       innings/match/phase facts
        │
        ▼
pipeline/validate.py        reconciliation + data-quality report
        │
        ▼
data/t20.duckdb  ◄──────────┐
        │                   │
        ├── Streamlit app    │
        │   (DuckDB queries) │
        │                   │
        └── Power BI marts ──┘
            (Parquet/CSV exports)
```

### Why DuckDB

- Handles millions of rows on a laptop.
- Zero-server, single-file, easy to back up and deploy.
- SQL views keep the app queries simple.
- Parquet exports feed Power BI without duplicating logic.

### Performance strategy

- Keep `fact_delivery` (~1M rows) for advanced visuals only.
- Pre-aggregate `fact_batting_innings`, `fact_bowling_innings`, `fact_player_match`, `fact_match`.
- Profile pages query aggregates, not raw deliveries.
- Cache Streamlit queries with `@st.cache_data`.
- On Streamlit Cloud, ship a pre-aggregated DuckDB file; keep raw Parquet out of the repo.

---

## 5. Data sources and licensing

### Cricsheet (primary)

- **What:** ball-by-ball JSON/CSV for T20Is, IPL, and other competitions.
- **Download:** Cricsheet Downloads page → "T20 internationals (men)" (`t20s_male_json.zip`) and "Indian Premier League" (`ipl_json.zip`); plus the people register.
- **Registers:** `people.csv` (player IDs/names). Cricsheet no longer publishes `matches.csv`; build the match index from each JSON file's `info` block.
- **Licence:** free/open under a Creative Commons Attribution licence. **Verify current terms on the site** and include: *"Data provided by Cricsheet."*
- **Access note:** the site may show a bot-check page. Download manually in a browser if `requests` is blocked. Do not bypass protections; just use the normal download.

### Enrichment (optional, Phase 3)

- **Wikidata (CC0):** player DOB, country, role, batting/bowling style.
- **Wikipedia (CC BY-SA):** cross-check bios; attribute if reused.
- **flagcdn:** country flags (public domain).
- **Avatars:** initials or generated identicons — no copyrighted photos.

### Do not use

- Cricbuzz/ESPNcricinfo scrapers (terms of service, blocking, legal risk).
- ICC logos, team logos, player photos without permission.
- Paywalled APIs unless you specifically need live data.

---

## 6. Repository structure

```
t20-player-intelligence/
├─ app/
│  ├─ Home.py
│  ├─ pages/
│  │  ├─ 1_Player_Profile.py
│  │  ├─ 2_Compare_Players.py
│  │  ├─ 3_Leaderboards.py
│  │  ├─ 4_Match_Scorecard.py
│  │  ├─ 5_Teams_Leagues.py
│  │  ├─ 6_Tournament_Report.py
│  │  └─ 7_About.py
│  ├─ components/
│  │  ├─ cards.py
│  │  ├─ charts.py
│  │  └─ filters.py
│  ├─ utils/
│  │  ├─ db.py
│  │  ├─ queries.py
│  │  └─ formatting.py
│  └─ .streamlit/config.toml
├─ pipeline/
│  ├─ download.py
│  ├─ parse.py
│  ├─ aggregate.py
│  ├─ validate.py
│  ├─ build_db.py
│  └─ export_powerbi.py
├─ data/
│  ├─ raw/            # gitignored
│  ├─ interim/        # Parquet, gitignored
│  ├─ processed/      # t20.duckdb, gitignored
│  └─ enrichment/
│     └─ players.csv  # manual bio/role data
├─ powerbi/
│  ├─ T20_Tournament_Report.pbip/
│  └─ screenshots/
├─ docs/
│  ├─ architecture.md
│  ├─ data_dictionary.md
│  ├─ methodology.md
│  └─ validation_report.md
├─ tests/
│  ├─ test_scoring_rules.py
│  ├─ test_reconciliation.py
│  └─ fixtures/
├─ requirements.txt
├─ .gitignore
└─ README.md
```

### `.gitignore`

```
data/raw/
data/interim/
data/processed/
.venv/
__pycache__/
*.pyc
.env
.streamlit/secrets.toml
```

---

## 7. Data model

### Dimensions

| Table | Grain | Key columns |
|---|---|---|
| `dim_player` | one player | `player_id`, `name`, `unique_name`, `country`, `role`, `batting_style`, `bowling_style`, `dob`, `avatar_url` |
| `dim_team` | one team | `team_id`, `team_name`, `short_name`, `team_type` (international/franchise), `country`, `league_id`, `flag_url` |
| `dim_league` | one competition | `league_id`, `league_name`, `league_type`, `gender`, `format` |
| `dim_season` | one season | `season_id`, `league_id`, `season_name`, `start_date`, `end_date`, `year` |
| `dim_venue` | one venue | `venue_id`, `venue_name`, `city`, `country`, `latitude`, `longitude` |
| `dim_date` | one date | `date_id`, `date`, `year`, `month`, `day`, `weekday` |
| `dim_phase` | one phase | `phase_id`, `phase_name`, `over_start`, `over_end` |
| `dim_dismissal` | one dismissal kind | `dismissal_id`, `dismissal_kind`, `bowler_credit`, `fielder_credit` |

### Facts

| Table | Grain | Key columns |
|---|---|---|
| `fact_match` | one match | `match_id`, `league_id`, `season_id`, `date_id`, `venue_id`, `team1_id`, `team2_id`, `toss_winner_id`, `toss_decision`, `winner_id`, `result_type`, `result_margin`, `method`, `overs`, `is_super_over`, `is_dls` |
| `fact_delivery` | one delivery | `delivery_id`, `match_id`, `innings`, `over`, `ball`, `batting_team_id`, `bowling_team_id`, `batter_id`, `bowler_id`, `non_striker_id`, `runs_batter`, `runs_extras`, `runs_total`, `extra_type`, `is_wicket`, `dismissal_kind`, `player_out_id`, `fielder_id`, `phase_id`, `is_legal_ball` |
| `fact_batting_innings` | one batter per innings | `batting_innings_id`, `match_id`, `player_id`, `team_id`, `opponent_id`, `innings`, `batting_position`, `runs`, `balls_faced`, `fours`, `sixes`, `dot_balls`, `strike_rate`, `is_out`, `dismissal_kind`, `bowler_id`, `fielder_id`, `date_id`, `venue_id`, `league_id` |
| `fact_bowling_innings` | one bowler per innings | `bowling_innings_id`, `match_id`, `player_id`, `team_id`, `opponent_id`, `innings`, `balls_bowled`, `runs_conceded`, `wickets`, `maidens`, `wides`, `no_balls`, `dot_balls`, `economy`, `date_id`, `venue_id`, `league_id` |
| `fact_fielding_innings` | one fielder per innings | `fielding_innings_id`, `match_id`, `player_id`, `team_id`, `catches`, `run_outs`, `stumpings`, `date_id` |
| `fact_player_match` | one player per match | `player_id`, `match_id`, `team_id`, `opponent_id`, `runs`, `balls`, `wickets`, `catches`, `run_outs`, `stumpings`, `is_potm`, `date_id`, `league_id` |
| `fact_phase_batting` | one player per phase per match | `player_id`, `match_id`, `phase_id`, `runs`, `balls`, `fours`, `sixes`, `dismissals` |
| `fact_phase_bowling` | one player per phase per match | `player_id`, `match_id`, `phase_id`, `balls`, `runs`, `wickets`, `dot_balls` |

### Views

- `v_player_career_batting` — by player × league × format.
- `v_player_career_bowling` — by player × league × format.
- `v_player_career_fielding`.
- `v_player_recent_form` — last N innings.
- `v_player_vs_opponent` — batting/bowling splits.
- `v_player_by_venue`.
- `v_player_by_season`.
- `v_leaderboard_runs`, `v_leaderboard_wickets`, `v_leaderboard_sixes`, `v_leaderboard_potm`, `v_leaderboard_sr`.

### Indexes

Create indexes on `player_id`, `match_id`, `league_id`, `date_id`, `team_id` in fact tables.

---

## 8. Scoring rules and metric definitions

These must be implemented once, tested, and documented. Wrong cricket logic is the fastest way to lose credibility.

### Deliveries

- **Legal ball:** exclude wides and no-balls.
- **Batter ball faced:** include no-balls; exclude wides.
- **Batter runs:** runs off the bat only.
- **Extras:** wides, no-balls, byes, leg-byes, penalty.
- **Bowler runs conceded:** runs off bat + wides + no-balls; exclude byes, leg-byes, penalty.

### Wickets

- **Bowler credit:** bowled, caught, lbw, stumped, hit wicket, caught and bowled.
- **No bowler credit:** run out, retired hurt, retired out, obstructing the field, handled the ball, timed out.
- **Catch credit:** fielders listed on a caught dismissal; caught-and-bowled credits the bowler.
- **Stumping credit:** wicketkeeper; bowler gets the wicket.
- **Run-out credit:** fielder(s); no bowler wicket.

### Batting metrics

| Metric | Definition |
|---|---|
| Runs | Sum of runs off the bat |
| Balls faced | Deliveries faced, excluding wides |
| Strike rate | Runs / balls faced × 100 |
| Average | Runs / dismissals (not-outs excluded from denominator) |
| Highest score | Max innings runs; note not-out |
| 50s / 100s | Innings 50–99 / 100+ |
| Boundary % | (4s + 6s) / balls faced × 100 |
| Dot-ball % | Dot balls faced / balls faced × 100 |
| Batting position | Order of first appearance in the innings |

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
| Maiden | Over with 0 runs conceded by the bowler (byes/leg-byes don't count; wides/no-balls do) |
| Dot-ball % | Legal deliveries with 0 runs conceded / legal deliveries |

### Match rules

- **Super Over:** store separately (`is_super_over = true`); exclude from career stats by default; expose a toggle. *(Implemented: regulation-only career views; opt-in `*_with_super_over` views and a Player Profile toggle; maidens also ignore Super Over overs.)*
- **DLS:** include player stats; flag the result method.
- **Retired hurt:** not out; no dismissal.
- **Absent hurt:** no innings.
- **Player of the Match:** from match info; if multiple, store all and mark the first.
- **Impact player:** handle if present in the data; otherwise ignore and document.

### Phase definitions (T20)

| Phase | Overs |
|---|---|
| Powerplay | 1–6 |
| Middle | 7–15 |
| Death | 16–20 |
| Super Over | separate |

---

## 9. Phase plan

### Phase 0 — Project setup (0.5 day)

**Tasks**
- [ ] Create GitHub repo `t20-player-intelligence`.
- [ ] Create folder structure from section 6.
- [ ] Create Python 3.11+ virtual environment.
- [ ] Add `requirements.txt`:
  ```
  streamlit
  plotly
  pandas
  polars
  duckdb
  pyarrow
  requests
  pytest
  rapidfuzz
  python-dotenv
  ```
- [ ] Add `.gitignore`, README skeleton, `.streamlit/config.toml`.
- [ ] Initial commit.

**Acceptance:** `pip install -r requirements.txt` succeeds; `streamlit hello` runs.

---

### Phase 1 — Data acquisition (0.5–1 day)

**Tasks**
- [x] Download from Cricsheet:
  - [x] All men's T20I matches: `t20s_male_json.zip`.
  - [x] IPL matches: `ipl_json.zip`.
  - [x] `people.csv` register from <https://cricsheet.org/register/people.csv>.
- [x] Store in `data/raw/`; record filenames, sizes, download dates in `docs/data_sources.md`.
- [x] Write `pipeline/download.py`:
  - [x] Idempotent download (skip if file exists).
  - [ ] Optional checksum logging.
  - [x] Graceful message if the site blocks automated requests (fallback: manual download).
- [x] Unzip and count JSON files; log match counts.

**Acceptance:** raw data present; counts logged; `download.py` re-runs without re-downloading. ✅

---

### Phase 2 — Parser (2–3 days)

**Tasks**
- [x] Build `staging_matches` by walking each JSON's `info` block (Cricsheet no longer ships `matches.csv`).
- [x] Parse `people.csv` → `staging_people`.
- [x] Parse each match JSON:
  - [x] `info`: dates, event, match_type, team_type, gender, teams, venue, city, toss, outcome, player_of_match, players, registry.
  - [x] `innings`: team, overs, deliveries.
  - [x] Delivery fields: batter, bowler, non-striker, runs (batter/extras/total), extras (wides/noballs/byes/legbyes/penalty), wickets (player_out/kind/fielders).
- [x] Build `fact_match` and `fact_delivery` DataFrames.
- [x] Add `fact_innings` (one row per innings) and `fact_wicket` (one row per wicket) for reliable totals and wicket credit.
- [x] Write Parquet to `data/interim/`.
- [x] Add unit tests for:
  - [x] Wide vs no-ball handling.
  - [x] Byes/leg-byes not charged to bowler.
  - [x] Wicket credit rules.
  - [x] Super Over separation.

**Acceptance:** 2024 final, 2026 final, and an IPL final parse correctly; innings totals reconcile. ✅ 19/19 validation checks pass.

---

### Phase 3 — Aggregation, dimensions, database (2–3 days)

**Tasks**
- [x] Build `dim_player` from `people.csv` + match registries.
- [x] Build `dim_team`, `dim_league`, `dim_season`, `dim_venue`, `dim_date`, `dim_phase`, `dim_dismissal`.
- [x] Build `fact_batting_innings`, `fact_bowling_innings`, `fact_fielding_innings`, `fact_player_match`.
- [x] Build `fact_phase_batting`, `fact_phase_bowling`.
- [ ] Enrich `dim_player` for top ~100 players:
  - [ ] Country, role, batting style, bowling style, DOB/age.
  - [ ] Source: Wikidata/Wikipedia/manual; record source per field.
- [x] Load `data/processed/t20.duckdb`.
- [x] Create views and indexes.
- [x] Run validation:
  - [x] Match count, innings count, delivery count.
  - [x] Runs reconciliation per innings.
  - [x] Wickets ≤ 10.
  - [x] No orphan `player_id`/`match_id`.
  - [x] No duplicate deliveries.
- [x] Spot-check 5 players against Cricbuzz/ESPNcricinfo:
  - [x] Virat Kohli
  - [x] Rohit Sharma
  - [x] Babar Azam
  - [x] Jasprit Bumrah
  - [x] Rashid Khan
- [x] Write `docs/validation_report.md`.

**Acceptance:** queries return correct career stats for the 5 players; validation report has zero unresolved errors.

**Status 2026-12-16:** core aggregation, DuckDB and 29 Power BI marts complete (including validated `fact_team_match`); 48/48 aggregate checks pass. Career views exclude Super Over innings by default (opt-in toggle on Player Profile). Career totals are Cricsheet-covered totals, not full official careers; enrichment remains pending. The Phase 4 Streamlit adapter now reads DuckDB directly.

---

### Phase 4 — Streamlit MVP (3–5 days)

**Design direction:** Option C — Modern Sports Analytics. The shell was built against the sample-data layer first, then the data adapter was swapped to DuckDB after Phase 3.

**Status 2026-12-06:** complete. Home, Player Profile and Leaderboards run on the live DuckDB layer with a demo fallback. Profile deep links, format splits and cached queries are working.

**Pages**
- [x] Home / Search.
- [x] Player Profile.
- [x] Leaderboards.

**Player Profile requirements**
- [x] Header: avatar/initials, name, country flag, role, batting/bowling style, age.
- [x] Filter: All T20s / Internationals / IPL.
- [x] KPI cards: Matches, Innings, Runs, Average, SR, 50s/100s, HS.
- [x] Bowling KPIs: Wickets, Economy, Average, SR, Best.
- [x] Charts: runs by season, SR by phase, dismissal breakdown, recent form.
- [x] Recent innings table.
- [x] Deep link: `?player=<player_id>`.
- [x] `@st.cache_data` on queries.

**Acceptance:** any player loads in <2s; stats match validation; deep links work.

---

### Phase 5 — Full app pages (3–5 days)

**Status 2026-12-06:** complete. Compare Players, Match Scorecard, Teams and About / Data are live on the DuckDB layer.

- [x] Compare Players (2–3 players; radar + table).
- [x] Match Scorecard (both innings, fall of wickets, partnerships, DLS/Super Over).
- [x] Teams / Leagues (squad list, team record, top performers).
- [x] About / Data (methodology, Cricsheet attribution, caveats).
- [x] UI polish:
  - [x] Custom CSS: compact stat cards, dark header, responsive layout.
  - [x] Consistent Plotly palette.
  - [x] Empty states and error messages.
  - [x] Mobile check.

**Acceptance:** all pages work; no unhandled exceptions; mobile usable.

---

### Phase 6 — Power BI companion (3–5 days)

**Status 2026-12-16:** PBIP built and versioned (`powerbi/CricScope.pbip` — 4 pages on
the `CricScopeDark` theme, 10-table semantic model with 36 DAX measures reading
`powerbi/csv/*.csv`; `MartFolder` is currently a machine-specific absolute path).
The Tournament Report tab rebuilds the report natively from DuckDB for nine presets.
Publish-to-web remains pending because no Power BI tenant credentials are available.

**Data fixes**
- [x] Legacy flat CSV superseded by the parsed star schema; dates, scores, wickets,
      margins, Super Over and completion flags are typed correctly in the marts.
- [x] Numeric `match_id`, `date_key`, scores, wickets, margin, `outcome_type`.
- [x] Populate `stage` (populated for 493 of 6,293 matches; events without a stage stay null).

**Model**
- [x] Export `fact_match`, `dim_team`, `dim_venue`, `dim_date`, `dim_league`,
      `dim_season` (and the full fact/dimension set) to `powerbi/marts/`.
- [x] Convert the PBIX to **PBIP** for Git-friendly version control.
- [x] Star schema designed and documented in `powerbi/model.md` (DuckDB implementation live).
- [x] Add a `_Measures` table with display folders in a rebuilt PBIX (36 measures).
- [x] Replace the 16 `Min()` cards with measures + a proper scorecard layout.

**Measures**
- [x] Matches, Completed, Wins, Losses, No Results, Win %.
- [x] Toss Win %, Win % After Winning Toss, Bat-First Win %, Chase Win %.
- [x] Avg 1st Innings, Avg 2nd Innings, Avg Aggregate, Highest/Lowest Total.
- [x] Avg Margin, Close Matches, 180+ Scores.
- [x] Venue: Matches Hosted, Avg 1st Innings, Chase Win %.
- [x] Team: Runs Scored, Runs Conceded, NRR proxy.
- [x] Player: POTM Awards, Top Score, Best Bowling.
- [x] DAX library documented in `powerbi/model.md`; native equivalents live in the app.

**Pages**
- [x] Tournament Overview (native).
- [x] Team Analysis (native).
- [x] Venue Analysis (native).
- [x] Match Explorer (native, links to the full scorecard).

**Publish and embed**
- [ ] Publish to Power BI Service.
- [ ] Enable **Publish to web** (if tenant allows); copy the embed URL.
- [x] Add `app/views/6_Tournament.py` with optional `components.iframe(PBI_EMBED_URL, height=900)`.
- [x] Add fallback: native report + legacy PBIX download if the iframe is unavailable.
- [x] Note in About: report is public; no sensitive data.

**Acceptance:** native companion loads; fallback works; model and DAX documented.
PBIP is built and versioned; publish-to-web remains pending tenant access.

---

### Phase 7 - Expand competitions (3-7 days)

**Status 2026-12-07:** complete. Added BBL, CPL, SA20 and ILT20. The Pakistan Super League (PSL) is intentionally excluded: no PSL records are downloaded, parsed or exposed.

- [x] Add BBL (662 matches).
- [x] Add CPL (445 matches).
- [x] Add SA20 (130 matches).
- [x] Add ILT20 (152 matches).
- [x] Normalize team names and leagues.
- [x] Update filters: All T20s / Internationals / each league.
- [x] Re-run validation; update counts and docs.

**Result:** 6,293 matches, 12,623 innings, 1,440,885 deliveries, 78,998 wickets; 19/19 parser checks and 48/48 aggregate checks pass.

**Acceptance:** league filter works; counts documented; no team-name duplicates.

---

### Phase 8 — Advanced analytics (optional, 1–2 weeks)

- [ ] Phase-wise scoring and economy dashboards.
- [ ] Pressure index (required run rate vs wickets).
- [ ] Win probability model (logistic regression/XGBoost) on ball-by-ball data.
- [ ] Momentum chart for a selected match.
- [ ] Player similarity/role clustering.
- [ ] "What-if" calculator (target, overs, wickets → win probability).

**Acceptance:** model validated on a holdout set; visuals explain the method.

---

### Phase 9 — Deployment and portfolio (2–4 days)

- [ ] Optimize the deployment database:
  - [ ] Aggregated tables only; raw Parquet excluded.
  - [ ] Check file size and Streamlit Cloud memory limits.
- [ ] Deploy to Streamlit Community Cloud from GitHub.
- [ ] Add secrets/config if needed.
- [ ] README:
  - [ ] Screenshots/GIF.
  - [ ] Architecture diagram.
  - [ ] Data dictionary link.
  - [ ] Methodology and caveats.
  - [ ] How to run locally.
  - [ ] Cricsheet attribution.
- [ ] Write a blog post: "Building a Cricbuzz-style T20 analytics app with Cricsheet, DuckDB, Streamlit, and Power BI."
- [ ] Record a 2-minute demo video.
- [ ] LinkedIn/GitHub post.

**Acceptance:** public URL works; repo clean; demo reproducible.

---

## 10. Streamlit app specification

### Navigation

```python
# app/Home.py
import streamlit as st

pages = {
    "Explore": [
        st.Page("views/1_Player_Profile.py", title="Player Profile", icon="🏏"),
        st.Page("pages/2_Compare_Players.py", title="Compare Players", icon="⚖️"),
        st.Page("pages/3_Leaderboards.py", title="Leaderboards", icon="🏆"),
    ],
    "Matches": [
        st.Page("pages/4_Match_Scorecard.py", title="Match Scorecard", icon="📋"),
        st.Page("pages/5_Teams_Leagues.py", title="Teams & Leagues", icon="🛡️"),
    ],
    "Reports": [
        st.Page("pages/6_Tournament_Report.py", title="Tournament Report", icon="📊"),
        st.Page("pages/7_About.py", title="About & Data", icon="ℹ️"),
    ],
}
st.navigation(pages).run()
```

### Player Profile layout

1. **Search bar** — `st.selectbox` with names; `rapidfuzz` for fuzzy search.
2. **Header** — avatar circle with initials, name, flag, role, styles, age.
3. **Format filter** — segmented control: All T20s / Internationals / IPL.
4. **KPI grid** — 4×2 cards: Matches, Runs, Average, SR, 50s/100s, HS; Wickets, Economy.
5. **Tabs** — Overview, Batting, Bowling, Fielding, Recent.
6. **Charts** — Plotly, consistent colors:
   - Runs by season (bar).
   - SR by phase (bar).
   - Dismissal breakdown (donut).
   - Performance vs opponent (horizontal bar).
   - Recent form (line).
7. **Recent innings table** — opponent, venue, date, runs, balls, SR, dismissal.
8. **Share** — copy URL with `?player=<id>`.

### Query pattern

```python
@st.cache_data(ttl=3600)
def get_player_career(player_id: str, league_id: str | None):
    con = get_connection()
    return con.execute("""
        SELECT *
        FROM v_player_career_batting
        WHERE player_id = ?
          AND (? IS NULL OR league_id = ?)
    """, [player_id, league_id, league_id]).df()
```

### UI notes

- Keep the header compact; Cricbuzz-style stats grid.
- Use `st.metric` or custom HTML cards, not giant charts above the fold.
- Show "not out" markers (e.g., `76*`).
- Show sample-size caveats on phase/opposition splits.
- Add a footer: "Data: Cricsheet. Built with Streamlit, DuckDB, Plotly."

---

## 11. Power BI companion specification

### Role

- Tournament/team/venue analysis.
- Embedded in Streamlit as the "Tournament Report" tab.
- Portfolio evidence of Power BI + DAX + star schema skills.

### Model

- Star schema: `fact_match` + `dim_team`, `dim_venue`, `dim_date`, `dim_league`, `dim_season`.
- Optional `fact_team_match` (one row per team per match) for team stats.
- Measures in `_Measures` with display folders.
- No bidirectional relationships.

### Pages

1. **Tournament Overview** — champion, KPI strip, stage funnel, results split, toss impact, top teams, venue scoring.
2. **Team Analysis** — W/L, win %, batting-first vs chasing, runs for/against, head-to-head matrix.
3. **Venue Analysis** — map, average scores, chase success, score distribution.
4. **Match Explorer** — redesigned scorecard from the existing page.

### Publish-to-web steps

1. Publish the report to a Power BI workspace.
2. File → Embed report → Publish to web (public).
3. Copy the iframe URL.
4. In Streamlit:
   ```python
   import streamlit.components.v1 as components
   POWERBI_URL = "https://app.powerbi.com/view?r=..."
   components.iframe(POWERBI_URL, height=900, scrolling=True)
   ```
5. Add a fallback link and screenshots if the iframe is blocked.

**Caveat:** Publish-to-web reports are public. Cricket stats are fine; never embed personal or confidential data.

---

## 12. Validation and testing

### Automated tests

> `pytest -q` runs 25 tests: `tests/test_parse.py` (3), `test_scoring_rules.py` (7), `test_reconciliation.py` (2), `test_views.py` (3), `test_app_data.py` (6) and `test_bootstrap.py` (4). Tests needing `data/processed/t20.duckdb` skip when it is absent; runtime validators remain the primary DB-level checks.

- [x] `test_scoring_rules.py`:
  - [x] Wide: no ball faced, 1 run extra, no legal ball. (in `test_parse.py`)
  - [x] No-ball: ball faced, run extra, no legal ball. (in `test_parse.py`)
  - [x] Bye/leg-bye: team run, not bowler run.
  - [x] Bowled/caught/lbw/stumped → bowler wicket. (bowled in `test_parse.py`; caught-and-bowled in `test_scoring_rules.py`)
  - [x] Run out → no bowler wicket.
  - [x] Caught-and-bowled → bowler wicket + catch.
- [x] `test_reconciliation.py`:
  - [x] Innings total = sum of deliveries.
  - [x] Wickets ≤ 10. (team wickets reconcile to delivery-level team wickets)
  - [x] Extras total = sum of extras.
  - [x] No duplicate delivery IDs.
- [x] `test_views.py`:
  - [x] Career runs = sum of innings runs.
  - [x] Strike rate formula.
  - [x] Bowling economy formula.

### Manual spot checks

Compare career stats for 5 players against Cricbuzz/ESPNcricinfo:
- Virat Kohli, Rohit Sharma, Babar Azam, Jasprit Bumrah, Rashid Khan.

Document the comparison in `docs/validation_report.md` with date and source.

### Data-quality report

Generate:
- Matches parsed / skipped (with reasons).
- Deliveries parsed.
- Innings reconciliation failures.
- Orphan keys.
- Duplicate matches.
- Players with missing bios.

---

## 13. Deployment

### Streamlit Community Cloud

1. Push the repo to GitHub.
2. Create `requirements.txt` at the root.
3. Deploy from Streamlit Cloud; set the main file to `app/Home.py`.
4. Ship a pre-aggregated `t20.duckdb` (or download it at startup from a release asset).
5. Keep raw Parquet out of the repo.

### Performance checklist

- [ ] Profile page queries use views, not raw deliveries.
- [ ] Indexes on `player_id`, `match_id`, `league_id`.
- [ ] `@st.cache_data` on expensive queries.
- [ ] Limit leaderboard rows (top 50/100).
- [ ] Compress the DuckDB file.
- [ ] Test cold start.

### Fallback hosting

- Render / Railway / Fly.io if Community Cloud memory is insufficient.
- Store the DuckDB file in object storage (S3/R2) and download on first run.

---

## 14. Portfolio packaging

### README sections

1. One-line pitch + screenshot/GIF.
2. Live demo link.
3. Features.
4. Architecture diagram.
5. Data sources and licence.
6. Data model.
7. Methodology (scoring rules, caveats).
8. How to run locally.
9. What I learned.
10. Future work.

### Blog post outline

- The problem: cricket stats are fragmented.
- The data: Cricsheet ball-by-ball.
- The pipeline: Python → DuckDB → Streamlit.
- The hard parts: wides/no-balls, wicket credit, player identity.
- The product: Cricbuzz-style profiles.
- The BI layer: Power BI tournament report.
- What's next: win probability, more leagues.

### Demo video (2 minutes)

1. Search a player.
2. Show career KPIs and phase chart.
3. Compare two players.
4. Open a match scorecard.
5. Show the embedded Power BI report.

---

## 15. Timeline

| Week | Focus | Output |
|---|---|---|
| 1 | Phases 0–3 | Raw data, parser, DuckDB, validated player stats |
| 2 | Phases 4–5 | Streamlit MVP + full pages |
| 3 | Phases 6–7 | Power BI companion + league expansion |
| 4 | Phases 8–9 | Advanced analytics, deployment, portfolio |

**Assumption:** 15–20 focused hours per week. Adjust dates, not scope, if time is tight.

---

## 16. Risks and mitigations

| Risk | Likelihood | Mitigation |
|---|---|---|
| Cricsheet bot-check blocks automated download | Medium | Manual browser download; keep `download.py` optional |
| Data volume slows Streamlit | Medium | Pre-aggregate; DuckDB; cache; limit deployment data |
| Cricket scoring edge cases produce wrong stats | High | Unit tests + 5-player spot checks + reconciliation |
| Player identity/name collisions | Medium | Use Cricsheet IDs; never join on names |
| Team names differ across leagues | High | Canonical mapping table + tests |
| Power BI publish-to-web disabled | Medium | Link-out fallback + screenshots |
| Copyright issues with photos/logos | High | Avatars, flags, no logos/photos |
| Scope creep (all leagues, all formats) | High | Freeze MVP; ship, then expand |
| Streamlit Cloud memory limits | Medium | Aggregated DB; object storage; fallback host |

---

## 17. Definition of done

- [ ] Public Streamlit app with player search, profile, leaderboards, compare, scorecard, teams.
- [ ] All men's T20Is + IPL, BBL, CPL, SA20 and ILT20 loaded and validated.
- [ ] 5-player spot checks match Cricbuzz/ESPNcricinfo.
- [ ] Power BI Tournament Report embedded (or linked with screenshots).
- [ ] Tests pass; validation report clean.
- [ ] README with screenshots, architecture, data dictionary, methodology.
- [ ] Blog post + 2-minute demo video.
- [ ] Cricsheet attribution in app and README.

---

## 18. Backlog / future work

- Add The Hundred and other T20 competitions (PSL remains excluded by request).
- Add women's T20Is.
- Add ODI/Test formats.
- Win probability and momentum models.
- Player similarity/role clustering.
- Fantasy points calculator.
- Live data via an official API.
- Mobile PWA wrapper.
- User accounts / saved comparisons.

---

## Appendix A — Existing PBIX audit

- **File:** `Cricket World Cup.pbix` (189 KB).
- **Report:** one page, 1280×720.
- **Visuals:** 16 cards, 1 slicer, 2 textboxes, 1 shape.
- **Data:** `ICC Mens T20 Worldcup.csv` — 55 matches, 20 teams, 9 venues, 22 columns.
- **Aggregation:** every card = `Min(column)`; slicer = `Match No.`.
- **Measures:** none.
- **Relationships:** none.
- **Theme:** default `CY24SU06`.
- **Key fixes:** section 2.

---

## Appendix B — Useful commands

```powershell
# Setup
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# Pipeline
python pipeline/download.py
python pipeline/parse.py
python pipeline/aggregate.py
python pipeline/validate.py
python pipeline/build_db.py
python pipeline/export_powerbi.py

# App
streamlit run app/Home.py

# Tests
pytest -q
```

---

## Appendix C — Data dictionary (starter)

### `fact_batting_innings`

| Column | Type | Description |
|---|---|---|
| `batting_innings_id` | VARCHAR | Surrogate key |
| `match_id` | VARCHAR | Cricsheet match ID |
| `player_id` | VARCHAR | Cricsheet player ID |
| `team_id` | VARCHAR | Batting team |
| `opponent_id` | VARCHAR | Bowling team |
| `innings` | INTEGER | 1 or 2 |
| `batting_position` | INTEGER | Order of first appearance |
| `runs` | INTEGER | Runs off the bat |
| `balls_faced` | INTEGER | Excludes wides |
| `fours` | INTEGER | Boundaries of 4 |
| `sixes` | INTEGER | Boundaries of 6 |
| `dot_balls` | INTEGER | Balls faced with 0 runs off the bat |
| `strike_rate` | DOUBLE | Runs / balls × 100 |
| `is_out` | BOOLEAN | Dismissed |
| `dismissal_kind` | VARCHAR | Bowled, caught, etc. |
| `bowler_id` | VARCHAR | Bowler credited |
| `fielder_id` | VARCHAR | Fielder credited |
| `date_id` | DATE | Match date |
| `venue_id` | VARCHAR | Venue |
| `league_id` | VARCHAR | Competition |

### `fact_bowling_innings`

| Column | Type | Description |
|---|---|---|
| `bowling_innings_id` | VARCHAR | Surrogate key |
| `match_id` | VARCHAR | Cricsheet match ID |
| `player_id` | VARCHAR | Cricsheet player ID |
| `team_id` | VARCHAR | Bowling team |
| `opponent_id` | VARCHAR | Batting team |
| `innings` | INTEGER | 1 or 2 |
| `balls_bowled` | INTEGER | Legal deliveries |
| `runs_conceded` | INTEGER | Batter runs + wides + no-balls |
| `wickets` | INTEGER | Bowler-credited dismissals |
| `maidens` | INTEGER | Maiden overs |
| `wides` | INTEGER | Wides bowled |
| `no_balls` | INTEGER | No-balls bowled |
| `dot_balls` | INTEGER | Legal balls with 0 runs conceded |
| `economy` | DOUBLE | Runs / overs |

---

*End of plan.*
