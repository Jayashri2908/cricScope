# Power BI Companion

Phase 6 rebuilds the original 2024 report as a tournament analytics companion.
The app ships a native **Tournament Report** tab built from the same DuckDB marts,
so the experience works without a Power BI tenant, licence or publish-to-web step.
The companion **PBIP project** (`CricScope.pbip`, 4-page report on the
`CricScopeDark` theme, 10-table semantic model with 36 DAX measures) is
versioned here; see [`model.md`](model.md) for the model as built.

## Inputs

- `legacy/2024/Cricket World Cup.pbix` — original single-match viewer (kept for reference).
- `legacy/2024/ICC Mens T20 Worldcup.csv` — original flat CSV, with known issues.
- `powerbi/marts/` — 29 clean Parquet marts exported by the pipeline (gitignored).
- `powerbi/csv/` - 10 CSV copies loaded by the Power BI model; refresh with `python -m pipeline.aggregate --powerbi-csv` (gitignored).
- `data/processed/t20.duckdb` — the live star schema the app reads.

## What the native tab covers

Nine tournament presets: T20 World Cup 2026, T20 World Cup 2024, IPL 2026,
IPL 2025, IPL 2024, BBL 2025/26, CPL 2026, SA20 2025/26 and ILT20 2025/26.

1. **Overview** — matches, runs, average first-innings score, 180+ scores, chase
   win %, toss-winner win %, leading run scorers and wicket takers, scoring by phase.
2. **Teams** — standings, matches, wins, losses, no results, win %, win-rate bars.
3. **Venues** — average first-innings score, average innings, chase win %, matches.
4. **Matches** — every covered match, scoreline, result, venue, link to scorecard.
5. **Power BI** — optional embedded report, legacy PBIX download, shared-model table.

## Rebuilding / refreshing the PBIP

The PBIP source is already built and versioned: open `powerbi/CricScope.pbip` in
Power BI Desktop. To rebuild from scratch:

1. Refresh `powerbi/marts/` and the 10 model CSV tables with
   `python -m pipeline.aggregate --powerbi-csv` (writes 29 Parquet marts and
   copies the model tables to `powerbi/csv/`).
2. Update the `MartFolder` expression in the model to point at your local `powerbi/csv/`
   folder (it is currently an absolute path on the build machine).
3. Refresh the model; the star schema and relationships are described in [`model.md`](model.md).
4. Save as PBIP and commit the `CricScope.Report/` and `CricScope.SemanticModel/` definitions.
5. Publish to the Power BI Service and enable **Publish to web** if the tenant allows.

## Embedding

Set the environment variable before starting Streamlit:

```powershell
$env:PBI_EMBED_URL = "https://app.powerbi.com/view?r=..."
.\.venv\Scripts\streamlit.exe run app\Home.py
```

`app/views/6_Tournament.py` renders the report in a 900px iframe. If the variable is
unset, the tab shows the native fallback and a download link for the legacy PBIX.

## Files

- `CricScope.pbip` — PBIP project entry point (versioned).
- `CricScope.Report/` — 4 report pages on the `CricScopeDark` theme (versioned).
- `CricScope.SemanticModel/` — 10 tables + `_Measures` (36 DAX measures), TMDL definition (versioned).
- `marts/` — 29 Parquet exports produced by the pipeline (gitignored).
- `csv/` - 10 CSV copies loaded by the model; refresh from `marts/` with `python -m pipeline.aggregate --powerbi-csv` (gitignored).
- `model.md` — star schema, relationships, measures and report pages as built.
- `screenshots/` — portfolio screenshots of each report page (to be added; local captures `pbi-screen.png` and `pbi-window.png` sit in the repo root and are gitignored).
- Scratch reports (`Test*.Report/`, `Test*.pbip`) and the `.pbi/` cache are gitignored.
