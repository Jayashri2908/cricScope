# Power BI Companion

Phase 6 rebuilds the original 2024 report into a proper tournament analytics report and embeds it in the Streamlit app.

## Inputs

- `legacy/2024/Cricket World Cup.pbix` — original single-match viewer.
- `legacy/2024/ICC Mens T20 Worldcup.csv` — original flat CSV, with known issues.
- `data/processed/` — clean marts exported by the pipeline.

## Planned pages

1. **Tournament Overview** — wins, margins, toss impact, scoring trends.
2. **Team Analysis** — team profiles, phase performance, head-to-head.
3. **Venue Analysis** — scoring by venue, chase vs defend, toss effect.
4. **Match Explorer** — slicer-driven scorecard with reliable measures.

## Steps

1. Fix the 12 data issues listed in `docs/plan.md` (Appendix A).
2. Export star-schema marts (dimensions + facts) to Parquet/CSV.
3. Convert the PBIX to PBIP for version control.
4. Build a star schema and a `_Measures` table.
5. Replace the `Min()` cards with explicit measures.
6. Publish to web and embed in `app/views/6_Tournament_Report.py`.
7. Keep a screenshot/link fallback if publish-to-web is blocked by the tenant.

## Files

- `screenshots/` — portfolio screenshots of each report page.
- The rebuilt `.pbix` / `.pbip` will be added in Phase 6. Working PBIX files are gitignored; the PBIP source will be versioned.
