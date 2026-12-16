# Validation report - Phase 2 parser + Phase 3 analytics

**Snapshot:** Cricsheet data downloaded 2026-12-07 (six competitions).  
**Commands:** `python -m pipeline.parse`, `python -m pipeline.validate`, `python -m pipeline.aggregate`, `python -m pipeline.validate_aggregate`  
**Result:** 19/19 parser checks and 48/48 aggregate checks passed.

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

`python -m pytest -q` → **25 passed** across `test_parse.py`,
`test_scoring_rules.py`, `test_reconciliation.py`, `test_views.py`,
`test_app_data.py` and `test_bootstrap.py`.

Covered:

- wide vs no-ball legality, ball faced, extras and bowler runs; byes/leg-byes
  not charged to the bowler
- boundary detection (`is_boundary`, `is_four`, `is_six`) and `non_boundary`
  overthrows (runs count, not a four)
- bowler wicket credit (`bowled`, caught-and-bowled with fielder credited to
  the bowler), `team_wicket`, dismissed player ID
- retired hurt not counted as a team or bowler wicket; run-out not a bowler
  wicket and fielder IDs recorded
- phase boundaries (Powerplay overs 1–6, Middle 7–15, Death 16–20)
- innings, match and delivery totals reconcile; unique delivery IDs; running
  innings totals match the running sum of deliveries
- Super Over flagging, `decided_by = super_over`, `Super Over` phase, and
  regulation vs Super Over innings reconciling separately
- DLS method (`win_by_runs`, `method`) and tie outcomes
- no-result and awarded matches
- aggregate SQL in an in-memory DuckDB: maiden rule (0 bowler runs, 6 legal
  balls, byes/leg-byes OK, incomplete overs and Super Overs excluded); career
  and by-league views exclude Super Overs by default with opt-in
  `*_with_super_over` variants
- integration check against the built database: all 48 aggregate validators
  pass, `fact_team_match` has two rows per match, career view totals reconcile
  to the underlying innings facts, no Super Over maidens
- app query layer against the built database: renamed-franchise team aliases
  (RCB era names) resolve, `v_team_summary` splits 6 tie side-rows from no
  results, Super Over scorecard includes wickets and partnerships, D/L tie
  outcomes surface, tournament match/standings totals include Super Over
  matches, and career defaults exclude Super Overs
- deployment snapshot bootstrap: gzip download with SHA-256 verification,
  checksum-mismatch rejection, no-op without a URL and short-circuit when the
  database is present

Data-quality invariants (orphans, duplicates, canonical names) remain runtime
validators in `pipeline.validate` and `pipeline.validate_aggregate`.

## Phase 3 analytics checks

`python -m pipeline.validate_aggregate` → **48/48 checks passed**.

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
| Maiden overs | 2,807 (0 in Super Overs; byes/leg-byes do not break a maiden) |
| Career views (default) | Super Over innings excluded: 1,705,449 runs vs 1,706,644 with `*_with_super_over` |
| Team-match rows | 12,586 (two per match; results, opponents, runs, wickets and balls reconcile) |

Power BI marts: **29 Parquet files** in `powerbi/marts/`.

### Career spot checks

Regulation-only totals from `v_player_career` (Super Over innings excluded;
the `*_with_super_over` views include them, e.g. Virat Kohli becomes 13,315
runs at 42.54 / 135.22). These are totals over the Cricsheet-covered matches,
not official career totals. Cricsheet withholds some matches, so the app
labels them accordingly.

| Player | Matches | Runs | Average | SR | Wickets | Economy |
|---|---:|---:|---:|---:|---:|---:|
| Virat Kohli | 393 | 13,299 | 42.49 | 135.14 | 8 | 8.52 |
| RG Sharma | 428 | 11,356 | 30.45 | 135.45 | 16 | 8.32 |
| Babar Azam | 158 | 5,016 | 36.88 | 126.13 | — | — |
| Jasprit Bumrah | 250 | 87 | 6.21 | 83.65 | 306 | 7.07 |
| Rashid Khan | 291 | 1,289 | 12.16 | 146.15 | 354 | 6.95 |

## Data-quality observations

These are source characteristics, not parser failures:

- 116 no-results and 3 ties; 58 matches include a Super Over, including one six-innings and one eight-innings match. Two ties ended via Duckworth-Lewis with no winner recorded.
- 3 awarded matches have `method = "Awarded"` and no margin.
- 118 retired-hurt and 6 retired-not-out wicket records are excluded from team wickets.
- 985 run-outs and 15 catches have no named fielder in the source.
- 8 matches span multiple dates.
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
