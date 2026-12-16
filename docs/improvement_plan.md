# Improvement Plan — Post-Phase 7 Audit (P2 / P3)

> **Created:** 2026-12-16
> **Baseline:** `ddc36fe` (`test: add scoring-rules, reconciliation, views and aggregate-rule tests`)
> **Status:** Implemented 2026-12-16 — see Execution log at the end.
> **Scope:** quality, correctness, robustness and polish on the built Phases 0–7 product.
> **Not in scope:** new competitions/formats, new analytics features, PSL, women's cricket.

## Baseline (verified)

- 6,293 matches · 12,623 innings · 1,440,885 deliveries · 29 Power BI Parquet marts.
- `python -m pipeline.validate`: 19/19 checks; `python -m pipeline.validate_aggregate`: 48/48 checks.
- `python -m pytest -q`: 15 passed; `ruff check app pipeline tests`: clean.
- Local `main` only; nothing pushed to `origin`. Working tree clean at baseline.

P1 correctness fixes (Super Over maiden rule, Super Over exclusion from career
stats by default, missing pytest suites) are already committed up to `ddc36fe`.

## Working rules

- One logical change per commit, conventional `type(scope): ...` messages.
- Run from `t20-player-intelligence/` with `.\.venv\Scripts\python.exe`.
- Rebuild `data/processed/t20.duckdb` and re-export marts after any pipeline SQL view change.
- Each lane checks its own scope (`ruff`, relevant `pytest`, relevant validator); full
  `pytest` + `validate_aggregate` run once after all writer lanes are reconciled.
- Do not commit raw data, `.venv`, DuckDB, Parquet or `powerbi/csv/`.
- Keep `README.md`, `docs/plan.md`, `docs/data_dictionary.md`,
  `docs/validation_report.md`, `pipeline/README.md` and `powerbi/README.md` consistent.

## P2 — Correctness, robustness, performance (fix now)

### P2-1. Team pages drop renamed-franchise history
- **Evidence:** `app/utils/data.py` `get_team` filters `v_batting_innings` /
  `v_bowling_innings` / `v_match_summary` by the canonical `v_team_summary.team`
  name, but those views store raw historical names. `fact_batting_innings` has no
  team-id column. 159 `dim_team` rows vs 163 distinct raw names; RCB page shows
  240 of 286 matches, Punjab 190/278, Delhi 161/281, Rising Pune 14/30.
- **Fix:** resolve the team's raw alias names from `fact_match` via `team1_id` /
  `team2_id`; filter top batters/bowlers by alias set and recent matches by team IDs.
- **Acceptance:** RCB `get_team` top batters span pre/post-rename names and recent
  list returns all matches (not just current name); no raw-name regression.
- **Commit:** `fix(app): resolve team aliases on the Teams page`

### P2-2. D/L ties reported as "NR" (No Result)
- **Evidence:** `_recent_batting` / `_recent_bowling` (`data.py`) and `_recent_row`
  (`app/views/5_Teams.py`) use `CASE WHEN winner IS NULL THEN 'NR'`; tournament
  standings (`data.py`) count ties in `no_results`; `v_team_summary` lumps
  `winner_id IS NULL` into `no_results`. All 3 ties (1142504, 1257949, 1322277)
  are legitimate D/L ties per Cricsheet (`outcome_type = 'tie'`).
- **Fix:** branch on `outcome_type = 'tie'` → `T` / `Tie` before the `winner IS NULL`
  fallback. Split `ties` from `no_results` in `v_team_summary` and tournament
  standings; include ties in the decided/win-% denominator. Show `T` column in
  tournament standings and `T` in Teams recent results.
- **Acceptance:** tie rows render `T`, NR rows render `NR`; `v_team_summary.ties`
  sums to 3 matches per side (6 side-rows); standings points/win% consistent.
- **Commit:** `fix(app): distinguish ties from no results in results and standings`

### P2-3. `get_match` applies Super Over policy inconsistently
- **Evidence:** `data.py` `get_match` returns all innings/batting/bowling rows
  (including Super Over) while `wickets` and `partnerships` add
  `super_over = false`; scorecard renders the SO innings with empty FOW and empty
  partnerships. 58 SO matches / 91 SO wickets affected.
- **Fix:** include Super Over rows consistently in all five queries (scorecard is
  match-level; the page already labels "including Super Over" and shows a
  `Super Over` chip). Remove the `super_over = false` filters on `wickets` and
  `partnerships` only; keep career/team/leaderboard views regulation-only.
- **Acceptance:** for a Super Over match, wickets and partnerships include the SO
  innings and the scorecard renders FOW/partnerships for every displayed innings.
- **Commit:** `fix(app): include super-over wickets and partnerships in scorecard`

### P2-4. Tournament page mixes match-level and innings-level Super Over filters
- **Evidence:** `get_tournament` summary/teams/matches list do not filter
  `fm.super_over`, while outcome/standings/venues add `fm.super_over = false`.
  On one page match-level counts disagree (W+L+NR ≠ matches shown).
- **Fix:** remove `fm.super_over = false` from outcome, standings and venue
  result clauses; keep innings-level `super_over = false` filters (regulation
  innings of SO matches only). Match-level stats then include all 58 SO matches,
  matching the summary, teams count and matches list.
- **Acceptance:** tournament `matches` equals matches listed and sum of standings
  W/L + NR; SO matches counted once at match level, regulation innings at
  innings level.
- **Commit:** `fix(app): align tournament match-level super-over filtering`

### P2-5. Streamlit requirement floor allows crashing version
- **Evidence:** `requirements.txt` has `streamlit>=1.40`; app uses
  `width="stretch"` on `st.button`/`st.plotly_chart`, introduced in Streamlit
  1.49 (1.40 lacks the parameter → `TypeError`). Installed is 1.68.0.
- **Fix:** raise floor to `streamlit>=1.49`.
- **Acceptance:** requirements match the API used; fresh install cannot select a
  version that crashes the first render.
- **Commit:** `chore(deps): raise Streamlit floor for width API`

### P2-6. Per-query DuckDB connections and N+1 profile/search queries
- **Evidence:** `data.py` `_query` opens/closes a connection per call; profile
  load runs ~77 queries across 7 formats; `search_players` calls
  `_summary_for_id` once per result row.
- **Fix:** one cached read-only connection resource with a per-query cursor;
  batch the player summaries in `search_players` into one `IN (...)` query
  (preserving result order); cache `_format_profile` where safe.
- **Acceptance:** profile and search return identical results to baseline; smoke
  script confirms values (Kohli default 13,299 runs / 42.49 / 135.14; with SO
  13,315 / 42.54 / 135.22).
- **Commit:** `perf(app): reuse read-only DuckDB connection and batch summaries`

### P2-7. Demo mode: three pages are dead ends
- **Evidence:** `list_matches`, `list_tournaments`, `list_teams` return `[]` in
  demo mode and the Scorecard / Tournament / Teams pages `st.stop()` with an
  info box. README claims a demo fallback when the DB is absent.
- **Fix:** provide compact demo fixtures (one match scorecard with innings,
  batting/bowling, wickets, partnerships; one tournament snapshot; two teams with
  leaders and recent results) so the three pages render labelled demo content.
  Keep `demo_banner()` visible; fixtures are clearly illustrative.
- **Acceptance:** with `data/processed/t20.duckdb` temporarily absent, all 8
  sidebar pages render without `st.stop()` and without reading DuckDB.
- **Commit:** `feat(app): add demo fixtures for scorecard, tournaments and teams`

## P3 — Polish, docs, quality gates (nice to have)

### P3-8. Seven unused dependencies
- **Evidence:** `requirements.txt` lists `polars`, `beautifulsoup4`, `lxml`,
  `tqdm`, `python-dotenv`, `numpy`, `scipy`; zero imports/usages across `*.py`.
- **Fix:** remove unused lines; keep `pandas`, `pyarrow`, `duckdb`, `streamlit`,
  `plotly`, `requests`, `pytest`, `ruff`.
- **Commit:** `chore(deps): remove unused dependencies`

### P3-9. No CI workflow
- **Evidence:** no `.github/` workflows; `ruff` and `pytest` run manually only.
- **Fix:** add `.github/workflows/ci.yml` running on push/PR: Python 3.13,
  `pip install -r requirements.txt`, `ruff check app pipeline tests`, `pytest -q`.
- **Commit:** `chore(ci): add ruff and pytest workflow`

### P3-10. Power BI CSV refresh is manual and undocumented
- **Evidence:** `powerbi/CricScope.SemanticModel/definition/expressions.tmdl`
  reads `MartFolder` CSVs; pipeline exports 29 Parquet marts to `powerbi/marts/`
  but no script writes the 10 model CSV tables; `powerbi/README.md` says "dump by
  hand". CSV files are older than marts.
- **Fix:** add `export_powerbi_csv()` to `pipeline/aggregate.py` and a
  `--powerbi-csv` flag that refreshes the 10 model CSVs from the exported
  Parquet marts; document the refresh step and the absolute `MartFolder` note.
- **Commit:** `feat(pipeline): export Power BI CSV tables from marts`

### P3-11. Dead code and dead player metadata
- **Evidence:** `data.py` `_dismissal_text` never called (duplicate lives in
  `4_Match_Scorecard.py`); `PLAYER_META` / `PLAYER_NAMES` contain Rohit Sharma id
  `94ed3e4b` with zero fact rows (real id `740742ef`).
- **Fix:** remove `_dismissal_text` and the dead `94ed3e4b` metadata/name entries.
- **Commit:** `refactor(app): remove dead dismissal helper and player id`

### P3-12. App query-layer regression tests
- **Evidence:** all 15 pytest tests target `pipeline/*`; none cover
  `app/utils/data.py`, where P2-1/P2-2/P2-3 live.
- **Fix:** add `tests/test_app_data.py` against the built DuckDB (skip if
  absent): team alias resolution returns RCB-era batters for RCB; tie rows render
  `T`; Super Over scorecard includes SO wickets/partnerships; career defaults
  exclude SO. Keep tests read-only.
- **Commit:** `test(app): cover team alias, tie labels and scorecard queries`

## Pending user decisions (not implemented in this plan)

1. **Licence choice** — `README.md` says "Code licence: to be added". Pick MIT,
   Apache-2.0 or another licence before adding `LICENSE`.
2. **GitHub push** — repo remains local on `main`; CI workflow will only run once
   pushed to GitHub.
3. **Power BI publish-to-web** — still a manual tenant step; app fallback and
   embed variable already work.

## Execution order

1. Commit this plan (`docs: add prioritized improvement plan for P2 and P3`).
2. P2-1 → P2-2 → P2-3 → P2-4 → P2-5 → P2-6 → P2-7.
3. P3-8 → P3-9 → P3-10 → P3-11 → P3-12.
4. Rebuild DB/marts if pipeline views changed; run full `validate_aggregate`,
   `pytest -q`, `ruff check`; update plan status and docs; commit final docs sync.

## Execution log (2026-12-16)

| Item | Commit | Result |
|---|---|---|
| Plan | `3d54429` | `docs: add prioritized improvement plan for P2 and P3` |
| P2-1 | `84f3c98` | `fix(app): resolve team aliases on the Teams page` |
| P2-2 | `762e9f4` | `fix(app): distinguish ties from no results in results and standings` |
| P2-3 | `861bb38` | `fix(app): include super-over wickets and partnerships in scorecard` |
| P2-4 | `e930e9a` | `fix(app): align tournament match-level super-over filtering` |
| P2-5 | `5969cc0` | `chore(deps): raise Streamlit floor for width API` |
| P3-8 | `4544dbe` | `chore(deps): remove unused dependencies` |
| P2-6 | `d6caa23` | `perf(app): reuse read-only DuckDB connection and batch summaries` |
| P2-7 | `67884cc` | `feat(app): add demo fixtures for scorecard, tournaments and teams` |
| P3-9 | `80f6a19` | `chore(ci): add ruff and pytest workflow` (CI only runs once pushed) |
| P3-10 | `154a5ee` | `feat(pipeline): export Power BI CSV tables from marts` |
| P3-11 | `63e5ddf` | `refactor(app): remove dead dismissal helper and player id` |
| P3-12 | `74e84c5` | `test(app): cover team alias, tie labels and scorecard queries` |

Outstanding user decisions remain: licence, pushing to GitHub, Power BI
publish-to-web.
