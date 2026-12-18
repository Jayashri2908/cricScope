# Improvement Plan - Post-Phase 7 Audit (P2 / P3)

> **Created:** 2026-12-16
> **Status:** Implemented 2026-12-16; carried into the Next.js app in `web/`, deployed on Vercel.
> **Scope:** quality, correctness, robustness and polish on the built Phases 0-7 product.

The audit fixed correctness and robustness issues in the original Python app. The app was
later rebuilt as a statically exported Next.js app with the same data contract, and the
fixes below are now implemented in `web/lib/data.ts`, the web pages and the pipeline.

## Baseline

- 6,293 matches, 12,623 innings, 1,440,885 deliveries, 29 Power BI Parquet marts.
- `python -m pipeline.validate`: 19/19 checks; `python -m pipeline.validate_aggregate`: 48/48 checks.
- `python -m pytest -q`: 15 passed across parser, scoring, reconciliation and view tests.
- `ruff check pipeline tests web/scripts`: clean.

## P2 - Correctness, robustness, performance

### P2-1. Team pages drop renamed-franchise history

- **Problem:** team pages filtered by the canonical team name, but raw historical views store
  former franchise names. 159 `dim_team` rows vs 163 distinct raw names; RCB showed 240 of
  286 matches, Punjab 190/278, Delhi 161/281, Rising Pune 14/30.
- **Fix:** resolve the team's raw alias names from `fact_match` via `team1_id` / `team2_id`;
  filter top batters/bowlers by alias set and recent matches by team IDs.
- **Where:** `getTeam()` in `web/lib/data.ts`, rendered by `web/components/pages/teams/`.

### P2-2. D/L ties reported as "NR" (No Result)

- **Problem:** recent-form logic treated `winner IS NULL` as no result and lumped ties into
  `no_results`. All 3 ties (1142504, 1257949, 1322277) are legitimate ties
  (`outcome_type = 'tie'`).
- **Fix:** branch on `outcome_type = 'tie'` for `T` / `Tie` before the `winner IS NULL`
  fallback; split `ties` from `no_results` in `v_team_summary` and standings; include ties in
  the decided/win-% denominator; show `T` in standings and recent results.
- **Where:** `web/lib/data.ts`, `web/components/pages/teams/` and the pipeline views.

### P2-3. `get_match` applies Super Over policy inconsistently

- **Problem:** match queries returned all innings/batting/bowling rows including Super Over,
  while wickets and partnerships added `super_over = false`, leaving Super Over innings
  without fall of wickets or partnerships. 58 Super Over matches / 91 Super Over wickets.
- **Fix:** include Super Over rows consistently in all scorecard queries; keep career, team
  and leaderboard views regulation-only.
- **Where:** `getMatch()` in `web/lib/data.ts`, rendered by `web/components/pages/scorecard/`.

### P2-4. Tournament page mixes match-level and innings-level Super Over filters

- **Problem:** tournament summary, teams and matches did not filter `fm.super_over`, while
  outcome, standings and venues added `fm.super_over = false`, so match-level counts
  disagreed on one page.
- **Fix:** remove `fm.super_over = false` from outcome, standings and venue result clauses;
  keep innings-level `super_over = false` filters. Match-level stats include all 58 Super
  Over matches; innings-level stats stay regulation-only.
- **Where:** `getTournament()` in `web/lib/data.ts`, rendered by `web/components/pages/tournament/`.

### P2-5. Dependency floor allowed a crashing version

- **Problem:** the original UI dependency floor predated an API used by the pages and could
  render a crashing version on a fresh install.
- **Fix:** floor raised. The dependency and the original app were later removed when the
  product moved to the Next.js app.

### P2-6. Per-query connections and N+1 profile/search queries

- **Problem:** each query opened a new database connection; profile loads ran ~77 queries
  across 7 formats; search resolved each summary separately.
- **Fix:** reuse a read-only connection, batch player summaries into one `IN (...)` query
  preserving order, and cache format profiles. The web data layer batches summaries and
  caches lookups on top of a single DuckDB-WASM connection.
- **Where:** `web/lib/data.ts`, `web/lib/db.ts`.

### P2-7. Missing-database fallback dead ends

- **Problem:** without a database, several pages stopped at an info box despite the README
  claiming a fallback.
- **Fix:** the original app gained labelled demo fixtures. The rebuilt web app instead gates
  data pages with `DataGate`: pages show a branded loading state and a specific error state
  with retry, and never present invented data as real.

## P3 - Polish, docs, quality gates

### P3-8. Unused dependencies

- Removed unused dependencies from `requirements.txt`; it now lists only the data stack
  (`pandas`, `pyarrow`, `duckdb`), `requests`, `pytest` and `ruff`.

### P3-9. CI workflow

- Added `.github/workflows/ci.yml`: Python 3.13, install `requirements.txt`, run
  `ruff check pipeline tests web/scripts`, then `pytest -q`.

### P3-10. Power BI CSV refresh

- Added `export_powerbi_csv()` and the `--powerbi-csv` flag to `pipeline/aggregate.py` to
  refresh the 10 model CSV tables from the exported Parquet marts; documented the step.

### P3-11. Dead code and dead player metadata

- Removed the unused dismissal helper and the dead `94ed3e4b` player id from player metadata.

### P3-12. Data-layer regression coverage

- Added regression tests for team aliases, ties, Super Over scorecard rows, tournament
  match-level totals and career default vs Super Over totals. When the original Python app
  was removed, those checks were superseded by the TypeScript data layer, the static build,
  browser verification and the aggregate validators.

## Commit map (2026-12-16)

| Item | Commit | Summary |
|---|---|---|
| Plan | `3d54429` | Add prioritized improvement plan for P2 and P3 |
| P2-1 | `84f3c98` | Resolve team aliases on the Teams page |
| P2-2 | `762e9f4` | Distinguish ties from no results in results and standings |
| P2-3 | `861bb38` | Include super-over wickets and partnerships in scorecard |
| P2-4 | `e930e9a` | Align tournament match-level super-over filtering |
| P2-5 | `5969cc0` | Raise UI dependency floor for width API |
| P3-8 | `4544dbe` | Remove unused dependencies |
| P2-6 | `d6caa23` | Reuse read-only DuckDB connection and batch summaries |
| P2-7 | `67884cc` | Add demo fixtures for scorecard, tournaments and teams |
| P3-9 | `80f6a19` | Add ruff and pytest workflow |
| P3-10 | `154a5ee` | Export Power BI CSV tables from marts |
| P3-11 | `63e5ddf` | Remove dead dismissal helper and player id |
| P3-12 | `74e84c5` | Cover team alias, tie labels and scorecard queries |

## Pending user decisions

1. **Licence** - choose and add `LICENSE`.
2. **Power BI publish-to-web** - set `NEXT_PUBLIC_PBI_EMBED_URL` once the report is published.
