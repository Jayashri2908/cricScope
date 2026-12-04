# Legacy 2024 Files

These are the original files from the first version of the project:

| File | What it is |
|---|---|
| `Cricket World Cup.pbix` | Original Power BI report: a single-match scorecard viewer for the 2024 T20 World Cup. |
| `ICC Mens T20 Worldcup.csv` | 55-row, 22-column match summary for the 2024 tournament. |
| `OIP.jpg` | Original reference image. |
| `T20 World Cup trophy.jpg` | Original hero image. |
| `World Cup Wallpaper.jpg` | Original background image. |

## Why keep them?

- The PBIX is the starting point for the Phase 6 companion report.
- The CSV is a useful validation sample for the 2024 tournament.
- The images document the original design direction.

## Rules

- Do not treat this CSV as the production dataset. The new pipeline uses Cricsheet ball-by-ball data.
- Do not edit these files in place. If a corrected version is needed, create a new file in `powerbi/` or `data/processed/`.
- Known issues in the CSV are documented in `docs/plan.md` (Appendix A). They include text-typed scores, a mislabelled Super 8 match, a missing Super Over result, and impossible bowling figures.
