# Data sources and snapshot

**Snapshot date:** 2026-12-07

All raw data comes from **Cricsheet** and is used under its open licence. Required attribution:

> Data provided by Cricsheet (<https://cricsheet.org/>).

No Cricbuzz, ESPNcricinfo, or other site is scraped. Player photos and competition logos are not included.

## Files

| File | Size | Extracted contents | Notes |
|---|---:|---|---|
| `t20s_male_json.zip` | 14,685,744 bytes | 3,661 match JSON files | All available men's T20 internationals |
| `ipl_json.zip` | 5,214,168 bytes | 1,243 match JSON files | Indian Premier League |
| `bbl_json.zip` | 2,719,518 bytes | 662 match JSON files | Big Bash League |
| `cpl_json.zip` | 1,840,153 bytes | 445 match JSON files | Caribbean Premier League |
| `sat_json.zip` | 533,101 bytes | 130 match JSON files | SA20 |
| `ilt_json.zip` | 665,616 bytes | 152 match JSON files | International League T20 |
| `people.csv` | 1,207,065 bytes | 19,033 player rows | Player IDs, names and cross-reference keys |

The Pakistan Super League (PSL) is intentionally excluded: no PSL archive is downloaded, parsed or exposed.

Local layout:

```
data/raw/incoming/          original downloads (gitignored)
data/raw/t20s_male_json.zip copied archive
data/raw/ipl_json.zip
data/raw/bbl_json.zip
data/raw/cpl_json.zip
data/raw/sat_json.zip
data/raw/ilt_json.zip
data/raw/people.csv
data/raw/extracted/t20i_male/  3,661 JSON
data/raw/extracted/ipl/        1,243 JSON
data/raw/extracted/bbl/          662 JSON
data/raw/extracted/cpl/          445 JSON
data/raw/extracted/sa20/         130 JSON
data/raw/extracted/ilt20/        152 JSON
```

Cricsheet no longer publishes `matches.csv`. The match index is built from each JSON file's `info` block by `pipeline/parse.py`.

## Parse snapshot

| Fact | Rows |
|---|---:|
| Matches | 6,293 |
| Innings | 12,623 |
| Deliveries | 1,440,885 |
| Wickets (all wicket records) | 78,998 |
| Team wickets | 78,874 |
| Players | 19,033 |

## Known coverage gaps

Cricsheet currently withholds matches at the request of rights holders. At the time of this snapshot:

- **388 matches are withheld**, including matches involving Afghanistan.
- **166 men's T20Is are withheld**.
- The 2024 T20 World Cup has **44 matches** in this dataset, not the full 55. The missing matches explain why Afghanistan's Rahmanullah Gurbaz (281 runs) is absent from the 2024 tournament leaderboard.
- The 2026 T20 World Cup has **49 matches** in this dataset. The published 2026 leaders (Sahibzada Farhan 383 runs; Jasprit Bumrah and Varun Chakravarthy 14 wickets each) are present and match the validation checks.

These gaps are a property of the source, not a parsing error. The app and documentation must say "available Cricsheet matches" rather than implying complete historical coverage.

## Source quirks handled by the parser

- Wides and no-balls are illegal deliveries; byes and leg-byes are not charged to the bowler.
- Penalty runs are kept separate from bowler runs.
- Super-over innings are flagged (`super_over`) on every fact; career views in the current build still aggregate `fact_player_match`, which includes Super Over participation, so regulation-only career aggregates are a planned change.
- `outcome.eliminator` identifies a Super Over winner; `outcome.bowl_out` identifies a bowl-out.
- Three matches were awarded (`method = "Awarded"`) with no runs/wickets margin.
- 116 matches are no-results and 3 are ties (two of the ties ended via Duckworth-Lewis with no winner recorded).
- 58 matches have at least one Super Over; two matches needed more than one (one six-innings match and one eight-innings match).
- 985 run-outs have no named fielder and 15 catches have no named fielder in the source. Fielding counts therefore undercount in those rare cases.
- 118 retired-hurt and 6 retired-not-out records are excluded from team wickets.
- Eight matches span more than one date; `match_date` and `end_date` preserve both.

## Reproducing the snapshot

```powershell
# 1. Download and extract (or place files in data/raw/incoming/ first)
python -m pipeline.download

# 2. Parse JSON to Parquet
python -m pipeline.parse

# 3. Validate against known scorecards
python -m pipeline.validate

# 4. Unit tests
python -m pytest -q
```
