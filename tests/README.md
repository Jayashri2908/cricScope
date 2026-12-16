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

`tests/test_parse.py` has 3 unit tests covering scoring rules, Super Over
separation, and no-result/awarded matches. Reconciliation, view, aggregate
SQL and data-quality checks currently run as the two validator modules
(`pipeline.validate`, `pipeline.validate_aggregate`) rather than pytest tests.
Additional pytest coverage (`test_scoring_rules.py`, `test_reconciliation.py`,
`test_views.py`) is planned in `docs/plan.md`.
