# Validation report - Phase 2 parser + Phase 3 analytics

**Snapshot:** Cricsheet data downloaded 2026-12-07 (six competitions).  
**Commands:** `python -m pipeline.parse`, `python -m pipeline.validate`, `python -m pipeline.aggregate`, `python -m pipeline.validate_aggregate`  
**Result:** 19/19 parser checks and 35/35 aggregate checks passed.

## Structural checks

| Check | Result |
|---|---|
| Matches parsed | 6,293 |
| Innings parsed | 12,623 |
| Deliveries parsed | 1,440,885 |
| Wicket records | 78,998 |
| Team wickets | 78,874 |
| Players in register | 19,033 |
| Delivery IDs unique | 0 duplicates |
| Batter/bowler IDs present | 0 missing |
| Innings ↔ match totals reconcile | 0 bad matches |
| Bowler runs exclude byes/leg-byes/penalties | 0 bad balls |

Reconciliation compares, for every match:

- sum of delivery `runs_total`
- sum of innings `runs`
- `fact_match.total_runs`
- legal balls at delivery, innings and match level
- delivery row count

## Known scorecards

| Match | Expected | Parsed |
|---|---|---|
| 2024 T20 World Cup final, India v South Africa | India 176/7; South Africa 169/8; India by 7 runs | ✅ exact |
| 2026 T20 World Cup final, India v New Zealand | India 255/5; New Zealand 159 all out; India by 96 runs | ✅ exact |
| IPL 2025 final, RCB v Punjab Kings | RCB 190/9; Punjab Kings 184/7; RCB by 6 runs | ✅ exact |
| 2019 England v New Zealand, Super Over | England won via Super Over; 4 innings | ✅ exact |

## Tournament leader checks

| Check | Expected | Parsed |
|---|---|---|
| 2026 World Cup most runs | Sahibzada Farhan, 383 | ✅ 383 |
| 2026 World Cup most wickets | Jasprit Bumrah and Varun Chakravarthy, 14 each | ✅ 14 each |

## Unit tests

`python -m pytest -q` → **3 passed**

Covered:

- wides vs no-balls: legality, ball faced, extras and bowler runs
- byes/leg-byes not charged to the bowler
- boundary vs overthrow (`non_boundary`)
- bowler wicket vs run-out / retired
- innings and match totals
- Super Over flagging, `decided_by`, and phase separation
- no-result and awarded matches

## Phase 3 analytics checks

`python -m pipeline.validate_aggregate` → **35/35 checks passed**.

| Check | Result |
|---|---|
| Matches / innings / deliveries | 6,293 / 12,623 / 1,440,885 |
| Batting / bowling / fielding innings | 99,642 / 74,689 / 45,733 |
| Player-match rows | 135,329 |
| Phase batting / bowling rows | 144,165 / 138,571 |
| Dimensions | 19,033 players · 159 teams · 242 venues |
| Duplicate delivery, match, player-match or player IDs | 0 |
| Match = innings = delivery runs | 1,813,595 |
| Batting runs + extras | 1,706,644 + 106,951 = 1,813,595 |
| Bowling runs = delivery bowler runs | 1,776,758 |
| Phase batting runs / bowling wickets / legal balls reconcile | ✅ exact |
| Split-season labels | `2025/26` ends 2026; `2026/27` ends 2027 |
| Canonical team names | RCB, Punjab Kings and Delhi Capitals, no old aliases |
| Orphan team / league / season / venue / date IDs | 0 |
| Known finals | 2024, 2026 and IPL 2025 exact |
| 2026 World Cup leaders | Farhan 383; Bumrah and Varun 14 each |
| Super Over matches | 58 |

Power BI marts: **28 Parquet files** in `powerbi/marts/`.

### Career spot checks

These are totals over the Cricsheet-covered matches, not official career
totals. Cricsheet withholds some matches, so the app labels them accordingly.

| Player | Matches | Runs | Average | SR | Wickets | Economy |
|---|---:|---:|---:|---:|---:|---:|
| Virat Kohli | 393 | 13,315 | 42.54 | 135.22 | 8 | 8.52 |
| Rohit Sharma | 428 | 11,373 | 30.49 | 135.54 | 16 | — |
| Babar Azam | 136 | 4,545 | 39.18 | 128.32 | — | — |
| Jasprit Bumrah | 250 | 87 | 6.21 | 83.65 | 310 | 7.09 |
| Rashid Khan | 154 | 644 | 13.70 | 155.93 | 181 | 7.31 |

## Data-quality observations

These are source characteristics, not parser failures:

- 90 no-results, 54 ties; 49 matches include a Super Over, including one six-innings and one eight-innings match.
- 3 awarded matches have `method = "Awarded"` and no margin.
- 80 retired-hurt and 5 retired-not-out records are excluded from team wickets.
- 579 run-outs and 15 catches have no named fielder in the source.
- 7 matches span multiple dates.
- 399 matches carry an `info.missing` note (commonly `player_of_match` or `reviews`).
- Cricsheet withholds 388 matches; the 2024 World Cup has 44 of 55 matches available, so Afghanistan players are absent from that tournament's leaderboards. The 2026 World Cup's published leaders are fully present.

## Reproduce

```powershell
python -m pipeline.parse
python -m pipeline.validate
python -m pipeline.aggregate
python -m pipeline.validate_aggregate
python -m pytest -q
```
