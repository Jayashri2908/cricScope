# Power BI Companion

Phase 6 rebuilds the original 2024 report as a tournament analytics companion.
The app ships a native **Tournament Report** tab built from the same DuckDB marts,
so the experience works without a Power BI tenant, licence or publish-to-web step.
The model and DAX for a rebuilt PBIX/PBIP are documented in [`model.md`](model.md).

## Inputs

- `legacy/2024/Cricket World Cup.pbix` — original single-match viewer (kept for reference).
- `legacy/2024/ICC Mens T20 Worldcup.csv` — original flat CSV, with known issues.
- `powerbi/marts/` — 28 clean Parquet marts exported by the pipeline.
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

## Rebuilding the PBIX/PBIP

1. Point Power BI at the Parquet files in `powerbi/marts/` (or import CSV copies).
2. Build the star schema and relationships described in [`model.md`](model.md).
3. Add the `_Measures` table with the documented DAX and display folders.
4. Build the four report pages listed in `model.md`.
5. Save as **PBIP** so the model and report definitions are Git-friendly.
6. Publish to the Power BI Service and enable **Publish to web** if the tenant allows.

## Embedding

Set the environment variable before starting Streamlit:

```powershell
$env:PBI_EMBED_URL = "https://app.powerbi.com/view?r=..."
.\.venv\Scripts\streamlit.exe run app\Home.py
```

`app/views/6_Tournament.py` renders the report in a 900px iframe. If the variable is
unset, the tab shows the native fallback and a download link for the legacy PBIX.

## Files

- `marts/` — 28 Parquet exports consumed by the Power BI model.
- `model.md` — star schema, relationships and DAX measure library.
- `screenshots/` — portfolio screenshots of each report page (to be added).
- Working `.pbix` files are gitignored; the PBIP source should be versioned when built.
