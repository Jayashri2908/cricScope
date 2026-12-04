# Pipeline

The pipeline turns Cricsheet ball-by-ball JSON into analytics tables.

## Phase 1 — download

```powershell
python -m pipeline.download --check
python -m pipeline.download
```

The MVP needs four files:

| File | What it contains |
|---|---|
| `t20i_male_json.zip` | All men's T20 internationals |
| `ipl_json.zip` | Indian Premier League |
| `people.csv` | Player register (IDs, names, identifiers) |
| `matches.csv` | Match register (IDs, dates, teams, venues) |

### If Cricsheet blocks the download

Cricsheet may serve an anti-bot proof-of-work page. The script does **not** bypass it. It will print instructions like this:

1. Open these URLs in a normal browser:
   - <https://cricsheet.org/downloads/t20i_male_json.zip>
   - <https://cricsheet.org/downloads/ipl_json.zip>
   - <https://cricsheet.org/downloads/people.csv>
   - <https://cricsheet.org/downloads/matches.csv>
2. Save them to `data/raw/incoming/`.
3. Run `python -m pipeline.download` again.

The downloader copies the files into `data/raw/`, validates that ZIPs are real ZIPs, and extracts them under `data/raw/extracted/<key>/`.

## Phase 2 — parse

`pipeline/parse.py` will read every match JSON and produce:

- `fact_match`
- `fact_delivery`

The parser must handle wides, no-balls, byes, leg-byes, penalty runs, super overs, retired hurt, and DLS-affected matches.

## Phase 3 — aggregate

`pipeline/aggregate.py` will build the dimensions and innings facts, then write `data/processed/t20.duckdb` and Parquet marts for Power BI.

## Notes

- Raw data is gitignored.
- Attribution: **"Data provided by Cricsheet."**
- Do not scrape Cricbuzz or ESPNcricinfo.
