# Pipeline

The pipeline turns Cricsheet ball-by-ball JSON into analytics tables.

## Phase 1 — download

```powershell
python -m pipeline.download --check
python -m pipeline.download
```

The pipeline needs seven files:

| File | What it contains |
|---|---|
| `t20s_male_json.zip` | All men's T20 internationals |
| `ipl_json.zip` | Indian Premier League |
| `bbl_json.zip` | Big Bash League |
| `cpl_json.zip` | Caribbean Premier League |
| `sat_json.zip` | SA20 |
| `ilt_json.zip` | International League T20 |
| `people.csv` | Player register (IDs, names, identifiers) |

The Pakistan Super League (PSL) is intentionally excluded; no PSL data is downloaded, parsed or exposed.

Cricsheet no longer publishes `matches.csv`; the match index is built from the JSON files in Phase 2.

### If Cricsheet blocks the download

Cricsheet may serve an anti-bot proof-of-work page. The script does **not** bypass it. It will print instructions like this:

1. Open these URLs in a normal browser:
   - <https://cricsheet.org/downloads/t20s_male_json.zip>
   - <https://cricsheet.org/downloads/ipl_json.zip>
   - <https://cricsheet.org/downloads/bbl_json.zip>
   - <https://cricsheet.org/downloads/cpl_json.zip>
   - <https://cricsheet.org/downloads/sat_json.zip>
   - <https://cricsheet.org/downloads/ilt_json.zip>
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

Current snapshot: **6,293 matches · 1,440,885 deliveries · 19/19 checks passed**.
See [`docs/data_dictionary.md`](../docs/data_dictionary.md) and
[`docs/validation_report.md`](../docs/validation_report.md).

## Phase 3 - aggregate

`pipeline/aggregate.py` builds the analytics layer from the interim Parquet
facts:

- dimensions: `dim_player`, `dim_team`, `dim_league`, `dim_season`,
  `dim_venue`, `dim_date`, `dim_phase`, `dim_dismissal`
- match and innings facts: `fact_match`, `fact_innings`, `fact_delivery`,
  `fact_wicket`
- innings facts: `fact_batting_innings`, `fact_bowling_innings`,
  `fact_fielding_innings`, `fact_player_match`, `fact_team_match`
- phase facts: `fact_phase_batting`, `fact_phase_bowling`
- serving views: `v_player_career*` (regulation-only by default;
  `v_player_career_with_super_over` / `v_player_career_by_league_with_super_over`
  opt in to Super Over innings), `v_player_dismissals`,
  `v_player_phase_*`, `v_match_summary`, `v_team_summary`,
  `v_batting_innings`, `v_bowling_innings`, `v_leaderboard_batting`,
  `v_leaderboard_bowling`
- `data/processed/t20.duckdb`
- 29 Parquet marts in `powerbi/marts/` for Power BI (`--include-deliveries` adds `fact_delivery`)
- `--powerbi-csv` refreshes the 10 model CSV copies in `powerbi/csv/` from the Parquet marts

```powershell
python -m pipeline.aggregate
python -m pipeline.aggregate --skip-marts
python -m pipeline.aggregate --powerbi-csv
python -m pipeline.validate_aggregate
```

Current snapshot: **6,293 matches · 99,642 batting innings · 74,689 bowling
innings · 48/48 aggregate checks passed** (12,586 team-match rows). The marts are generated files and
are gitignored.

## Notes

- Raw data is gitignored.
- Attribution: **"Data provided by Cricsheet."**
- Do not scrape Cricbuzz or ESPNcricinfo.
