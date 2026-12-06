# Pipeline

The pipeline turns Cricsheet ball-by-ball JSON into analytics tables.

## Phase 1 — download

```powershell
python -m pipeline.download --check
python -m pipeline.download
```

The MVP needs three files:

| File | What it contains |
|---|---|
| `t20s_male_json.zip` | All men's T20 internationals |
| `ipl_json.zip` | Indian Premier League |
| `people.csv` | Player register (IDs, names, identifiers) |

Cricsheet no longer publishes `matches.csv`; the match index is built from the JSON files in Phase 2.

### If Cricsheet blocks the download

Cricsheet may serve an anti-bot proof-of-work page. The script does **not** bypass it. It will print instructions like this:

1. Open these URLs in a normal browser:
   - <https://cricsheet.org/downloads/t20s_male_json.zip>
   - <https://cricsheet.org/downloads/ipl_json.zip>
   - <https://cricsheet.org/register/people.csv>
2. Save them to `data/raw/incoming/`.
3. Run `python -m pipeline.download` again.

The downloader copies the files into `data/raw/`, validates that ZIPs are real ZIPs, and extracts them under `data/raw/extracted/<key>/`.

## Phase 2 - parse

`pipeline/parse.py` reads every match JSON and writes:

- `fact_match` — one row per match
- `fact_innings` — one row per innings, including Super Overs
- `fact_delivery` — one row per ball
- `fact_wicket` — one row per wicket (a ball can have more than one)
- `dim_player` — from `people.csv`

Outputs are Parquet in `data/interim/` (gitignored).

```powershell
python -m pipeline.parse
python -m pipeline.parse --source ipl
python -m pipeline.parse --limit 50   # smoke test
```

The parser handles wides, no-balls, byes, leg-byes, penalty runs, super overs,
retired hurt, DLS, awarded matches, run-outs with multiple fielders and
caught-and-bowled credit.

Validate against known scorecards and structural invariants:

```powershell
python -m pipeline.validate
```

Current snapshot: **4,904 matches · 1,119,182 deliveries · 19/19 checks passed**.
See [`docs/data_dictionary.md`](../docs/data_dictionary.md) and
[`docs/validation_report.md`](../docs/validation_report.md).

## Phase 3 - aggregate

`pipeline/aggregate.py` will build the dimensions and innings facts, then write
`data/processed/t20.duckdb` and Parquet marts for the app and Power BI.

## Notes

- Raw data is gitignored.
- Attribution: **"Data provided by Cricsheet."**
- Do not scrape Cricbuzz or ESPNcricinfo.
