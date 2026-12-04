# Tests

## Strategy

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

Tests are added in Phase 2–3 as the parser and aggregations are built.
