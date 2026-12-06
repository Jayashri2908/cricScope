# Validation report — Phase 2 parser

**Snapshot:** Cricsheet data downloaded 2026-12-06.  
**Command:** `python -m pipeline.parse` then `python -m pipeline.validate`  
**Result:** 19/19 checks passed.

## Structural checks

| Check | Result |
|---|---|
| Matches parsed | 4,904 |
| Innings parsed | 9,847 |
| Deliveries parsed | 1,119,182 |
| Wicket records | 61,810 |
| Team wickets | 61,725 |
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
python -m pytest -q
```
