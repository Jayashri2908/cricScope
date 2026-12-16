# Tests

## Strategy (target coverage; see Current coverage below for what exists today)

- **Unit tests** for scoring rules: legal balls, wides, no-balls, byes, leg-byes, wicket credit, super overs, retired hurt.
- **Reconciliation tests** for match totals: runs, wickets, balls, extras, and innings totals must match the source JSON.
- **View tests** for career and phase aggregations: known player totals must match spot checks.
- **Data-quality tests** for required fields, duplicate IDs, and orphan foreign keys.

## Fixtures

Small, hand-checked JSON snippets go in `fixtures/`. Do not commit full Cricsheet archives.

## Running

```powershell
pytest -q
```

## Current coverage

25 pytest tests across six files, all passing alongside the two validator
modules (`pipeline.validate`, 19 checks; `pipeline.validate_aggregate`, 48
checks):

- `tests/test_parse.py` (3 tests): wide/no-ball legality, extras and bowler
  runs, byes/leg-byes, boundary flags, bowler wicket credit, innings/match
  totals, overs display, phase, target, stage, player-of-match, Super Over
  flagging and separation, no-result and awarded matches.
- `tests/test_scoring_rules.py` (7 tests): retired hurt is not a team or
  bowler wicket, run-out fielder IDs, caught-and-bowled bowler wicket and
  catch, `non_boundary` overthrows, leg-byes legal but not bowler runs, phase
  boundaries, DLS method and tie outcomes.
- `tests/test_reconciliation.py` (2 tests): match/innings/delivery totals
  (runs, wickets, legal balls, extras, boundaries, dot balls, running totals)
  and unique delivery IDs; Super Over innings reconcile separately.
- `tests/test_views.py` (3 tests): in-memory DuckDB tests of the aggregate SQL
  (maiden rule excludes Super Overs and incomplete overs, byes/leg-byes do
  not break a maiden; career views exclude Super Overs by default with
  opt-in `_with_super_over` variants) plus a built-database integration test
  running the aggregate validators and team-match invariants (skipped if
  `data/processed/t20.duckdb` is absent).
- `tests/test_app_data.py` (6 tests, skipped if the built DB is absent): team
  alias resolution across renamed franchises (RCB), ties vs no-results in
  `v_team_summary`, Super Over wickets and partnerships in the scorecard query,
  D/L tie outcomes, tournament match-level totals including Super Overs, and
  career default vs `include_super_over` totals.
- `tests/test_bootstrap.py` (4 tests, no database required): deployment snapshot
  download from a gzipped URL with SHA-256 verification, checksum-mismatch
  rejection and temp-file cleanup, no-op without a URL, and short-circuit when
  the database already exists.

Data-quality checks (orphans, duplicates, canonical names) remain runtime
validators in `pipeline.validate` and `pipeline.validate_aggregate`; manual
spot checks live in `docs/validation_report.md`.
