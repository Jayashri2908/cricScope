# Data sources and snapshot

**Snapshot date:** 2026-12-06

All raw data comes from **Cricsheet** and is used under its open licence. Required attribution:

> Data provided by Cricsheet (<https://cricsheet.org/>).

No Cricbuzz, ESPNcricinfo, or other site is scraped. Player photos and competition logos are not included.

## Files

| File | Size | Extracted contents | Notes |
|---|---:|---|---|
| `t20s_male_json.zip` | 14,685,744 bytes | 3,661 match JSON files | All available men's T20 internationals |
| `ipl_json.zip` | 5,214,168 bytes | 1,243 match JSON files | Indian Premier League |
| `people.csv` | 1,207,065 bytes | 19,033 player rows | Player IDs, names and cross-reference keys |

Local layout:

```
data/raw/incoming/          original downloads (gitignored)
data/raw/t20s_male_json.zip copied archive
data/raw/ipl_json.zip
data/raw/people.csv
data/raw/extracted/t20i_male/  3,661 JSON
data/raw/extracted/ipl/        1,243 JSON
```

Cricsheet no longer publishes `matches.csv`. The match index is built from each JSON file's `info` block by `pipeline/parse.py`.

## Parse snapshot

| Fact | Rows |
|---|---:|
| Matches | 4,904 |
| Innings | 9,847 |
| Deliveries | 1,119,182 |
| Wickets (all wicket records) | 61,810 |
| Team wickets | 61,725 |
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
- Super-over innings are flagged and excluded from career aggregates by default.
- `outcome.eliminator` identifies a Super Over winner; `outcome.bowl_out` identifies a bowl-out.
- Three matches were awarded (`method = "Awarded"`) with no runs/wickets margin.
- 90 matches are no-results and 54 are ties (some decided by Super Over or bowl-out).
- 49 matches have at least one Super Over; three matches needed more than one (one six-innings match and one eight-innings match).
- 579 run-outs have no named fielder, and 15 catches have no named fielder in the source. Fielding counts therefore undercount in those rare cases.
- 80 retired-hurt and 5 retired-not-out records are excluded from team wickets.
- Seven matches span more than one date; `match_date` and `end_date` preserve both.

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
