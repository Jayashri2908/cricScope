"""Parse Cricsheet JSON into tidy Parquet facts.

Input
-----
``data/raw/extracted/t20i_male/*.json`` and
``data/raw/extracted/ipl/*.json`` plus ``data/raw/people.csv``.

Output
------
``data/interim/fact_match.parquet``
``data/interim/fact_innings.parquet``
``data/interim/fact_delivery.parquet``
``data/interim/fact_wicket.parquet``
``data/interim/dim_player.parquet``

The parser deliberately keeps the raw Cricsheet names and IDs. Team-name
normalisation and player display names are handled in the aggregation layer so
the raw facts stay auditable.

Usage
-----
    python -m pipeline.parse
    python -m pipeline.parse --source ipl
    python -m pipeline.parse --limit 50
"""

from __future__ import annotations

import argparse
import json
from collections.abc import Iterable, Sequence
from datetime import date as Date
from pathlib import Path
from typing import Any

import pandas as pd
import pyarrow as pa
import pyarrow.parquet as pq

from .config import (
    EXTRACTED_DIR,
    INTERIM_DIR,
    RAW_DIR,
    ensure_dirs,
)

# PSL is deliberately absent: the project must not use any PSL records.
SOURCES = ("t20i_male", "ipl", "bbl", "cpl", "sa20", "ilt20")

MATCH_SCHEMA = pa.schema(
    [
        ("match_id", pa.string()),
        ("source", pa.string()),
        ("competition", pa.string()),
        ("stage", pa.string()),
        ("event_match_number", pa.int64()),
        ("match_type_number", pa.int64()),
        ("match_type", pa.string()),
        ("team_type", pa.string()),
        ("gender", pa.string()),
        ("season", pa.string()),
        ("match_date", pa.date32()),
        ("end_date", pa.date32()),
        ("date_count", pa.int64()),
        ("venue", pa.string()),
        ("city", pa.string()),
        ("venue_id", pa.string()),
        ("team1", pa.string()),
        ("team2", pa.string()),
        ("toss_winner", pa.string()),
        ("toss_decision", pa.string()),
        ("winner", pa.string()),
        ("outcome_type", pa.string()),
        ("decided_by", pa.string()),
        ("win_by_runs", pa.int64()),
        ("win_by_wickets", pa.int64()),
        ("method", pa.string()),
        ("super_over", pa.bool_()),
        ("player_of_match", pa.string()),
        ("player_of_match_id", pa.string()),
        ("scheduled_overs", pa.int64()),
        ("balls_per_over", pa.int64()),
        ("innings_count", pa.int64()),
        ("total_runs", pa.int64()),
        ("total_wickets", pa.int64()),
        ("total_legal_balls", pa.int64()),
        ("total_deliveries", pa.int64()),
        ("has_missing_info", pa.bool_()),
        ("missing_fields", pa.string()),
    ]
)

INNINGS_SCHEMA = pa.schema(
    [
        ("match_id", pa.string()),
        ("innings_number", pa.int64()),
        ("batting_team", pa.string()),
        ("bowling_team", pa.string()),
        ("super_over", pa.bool_()),
        ("runs", pa.int64()),
        ("wickets", pa.int64()),
        ("legal_balls", pa.int64()),
        ("overs", pa.string()),
        ("extras", pa.int64()),
        ("wides", pa.int64()),
        ("noballs", pa.int64()),
        ("byes", pa.int64()),
        ("legbyes", pa.int64()),
        ("penalty", pa.int64()),
        ("fours", pa.int64()),
        ("sixes", pa.int64()),
        ("dot_balls", pa.int64()),
        ("target_runs", pa.int64()),
        ("target_overs", pa.int64()),
    ]
)

DELIVERY_SCHEMA = pa.schema(
    [
        ("delivery_id", pa.string()),
        ("match_id", pa.string()),
        ("source", pa.string()),
        ("innings_number", pa.int64()),
        ("batting_team", pa.string()),
        ("bowling_team", pa.string()),
        ("super_over", pa.bool_()),
        ("over_number", pa.int64()),
        ("ball_in_over", pa.int64()),
        ("legal_ball_number", pa.int64()),
        ("actual_delivery", pa.string()),
        ("phase", pa.string()),
        ("batter_id", pa.string()),
        ("batter_name", pa.string()),
        ("bowler_id", pa.string()),
        ("bowler_name", pa.string()),
        ("non_striker_id", pa.string()),
        ("non_striker_name", pa.string()),
        ("runs_batter", pa.int64()),
        ("runs_extras", pa.int64()),
        ("runs_total", pa.int64()),
        ("bowler_runs", pa.int64()),
        ("extras_wides", pa.int64()),
        ("extras_noballs", pa.int64()),
        ("extras_byes", pa.int64()),
        ("extras_legbyes", pa.int64()),
        ("extras_penalty", pa.int64()),
        ("is_legal_ball", pa.bool_()),
        ("is_ball_faced", pa.bool_()),
        ("is_boundary", pa.bool_()),
        ("is_four", pa.bool_()),
        ("is_six", pa.bool_()),
        ("is_dot_ball", pa.bool_()),
        ("is_wicket", pa.bool_()),
        ("wicket_count", pa.int64()),
        ("innings_runs_after", pa.int64()),
        ("innings_wickets_after", pa.int64()),
    ]
)

WICKET_SCHEMA = pa.schema(
    [
        ("match_id", pa.string()),
        ("innings_number", pa.int64()),
        ("delivery_id", pa.string()),
        ("wicket_seq", pa.int64()),
        ("over_number", pa.int64()),
        ("ball_in_over", pa.int64()),
        ("batter_id", pa.string()),
        ("batter_name", pa.string()),
        ("bowler_id", pa.string()),
        ("bowler_name", pa.string()),
        ("player_out_id", pa.string()),
        ("player_out_name", pa.string()),
        ("wicket_kind", pa.string()),
        ("is_bowler_wicket", pa.bool_()),
        ("fielder_1_id", pa.string()),
        ("fielder_1_name", pa.string()),
        ("fielder_2_id", pa.string()),
        ("fielder_2_name", pa.string()),
        ("fielder_3_id", pa.string()),
        ("fielder_3_name", pa.string()),
        ("fielder_count", pa.int64()),
        ("team_wicket", pa.bool_()),
        ("super_over", pa.bool_()),
    ]
)

DIM_PLAYER_SCHEMA = pa.schema(
    [
        ("player_id", pa.string()),
        ("name", pa.string()),
        ("unique_name", pa.string()),
        ("cricinfo_id", pa.string()),
        ("cricbuzz_id", pa.string()),
    ]
)

# Wickets credited to the bowler. Run-outs, retirements and obstruction do not
# count; stumpings and caught-and-bowled do.
BOWLER_WICKET_KINDS = {
    "bowled",
    "caught",
    "lbw",
    "stumped",
    "hit wicket",
    "caught and bowled",
}
NON_TEAM_WICKET_KINDS = {"retired hurt", "retired not out"}


def _int(value: Any, default: int | None = None) -> int | None:
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


def _date(value: Any) -> Date | None:
    if not value:
        return None
    try:
        return Date.fromisoformat(str(value))
    except ValueError:
        return None


def _overs(legal_balls: int) -> str:
    return f"{legal_balls // 6}.{legal_balls % 6}"


def _load_people() -> tuple[pd.DataFrame, dict[str, str]]:
    path = RAW_DIR / "people.csv"
    if not path.is_file():
        raise FileNotFoundError(f"people register not found: {path}")

    people = pd.read_csv(path, dtype=str, keep_default_na=False)
    people = people.rename(
        columns={
            "identifier": "player_id",
            "key_cricinfo": "cricinfo_id",
            "key_cricbuzz": "cricbuzz_id",
        }
    )
    needed = ["player_id", "name", "unique_name", "cricinfo_id", "cricbuzz_id"]
    for column in needed:
        if column not in people.columns:
            people[column] = ""
    people = people[needed].copy()
    people["name"] = people["name"].where(people["name"].str.strip() != "", people["unique_name"])
    people = people[people["player_id"].str.strip() != ""].drop_duplicates("player_id")
    for column in needed:
        people[column] = people[column].replace("", None)

    by_name: dict[str, str] = {}
    for row in people.itertuples(index=False):
        if row.name:
            by_name[str(row.name)] = str(row.player_id)
        if row.unique_name:
            by_name.setdefault(str(row.unique_name), str(row.player_id))
    return people, by_name


def _to_table(rows: Sequence[dict[str, Any]], schema: pa.Schema) -> pa.Table:
    frame = pd.DataFrame(rows, columns=[field.name for field in schema])
    for field in schema:
        values = frame[field.name].tolist()
        if pa.types.is_integer(field.type):
            frame[field.name] = pd.array(values, dtype="Int64")
        elif pa.types.is_boolean(field.type):
            frame[field.name] = pd.array(values, dtype="boolean")
    return pa.Table.from_pandas(frame, schema=schema, preserve_index=False)


def _write_rows(rows: Sequence[dict[str, Any]], schema: pa.Schema, path: Path) -> None:
    table = _to_table(rows, schema)
    pq.write_table(table, path, compression="zstd")


def _player_id(name: str | None, registry: dict[str, str], people_by_name: dict[str, str]) -> str | None:
    if not name:
        return None
    return registry.get(name) or people_by_name.get(name)


def _wicket_fields(
    wicket: dict[str, Any],
    *,
    bowler_name: str | None,
    registry: dict[str, str],
    people_by_name: dict[str, str],
) -> dict[str, Any]:
    kind = wicket.get("kind")
    fielders = wicket.get("fielders") or []
    names = [fielder.get("name") for fielder in fielders if fielder.get("name")]

    # A caught-and-bowled is a catch for the bowler even though Cricsheet
    # normally leaves the fielders list empty.
    if kind == "caught and bowled" and not names and bowler_name:
        names = [bowler_name]

    ids = [_player_id(name, registry, people_by_name) for name in names]
    padded_names = (names + [None, None, None])[:3]
    padded_ids = (ids + [None, None, None])[:3]
    return {
        "fielder_1_id": padded_ids[0],
        "fielder_1_name": padded_names[0],
        "fielder_2_id": padded_ids[1],
        "fielder_2_name": padded_names[1],
        "fielder_3_id": padded_ids[2],
        "fielder_3_name": padded_names[2],
        "fielder_count": len(fielders) if fielders else (1 if names else 0),
    }


def parse_match(
    path: Path,
    source: str,
    people_by_name: dict[str, str],
) -> tuple[dict[str, Any], list[dict[str, Any]], list[dict[str, Any]], list[dict[str, Any]]]:
    with path.open(encoding="utf-8") as handle:
        data = json.load(handle)

    info = data.get("info", {})
    innings = data.get("innings", [])
    registry = info.get("registry", {}).get("people", {})
    venues = info.get("registry", {}).get("venues", {})
    teams = info.get("teams", [])
    team1 = teams[0] if len(teams) > 0 else None
    team2 = teams[1] if len(teams) > 1 else None

    event = info.get("event") or {}
    outcome = info.get("outcome") or {}
    by = outcome.get("by") or {}
    result = outcome.get("result")
    eliminator = outcome.get("eliminator")
    bowl_out = outcome.get("bowl_out")
    winner = outcome.get("winner") or eliminator or bowl_out

    if winner:
        outcome_type = "win"
    elif result == "tie":
        outcome_type = "tie"
    elif result == "no result":
        outcome_type = "no_result"
    else:
        outcome_type = "unknown"

    if eliminator:
        decided_by = "super_over"
    elif bowl_out:
        decided_by = "bowl_out"
    elif "runs" in by:
        decided_by = "runs"
    elif "wickets" in by:
        decided_by = "wickets"
    elif result == "tie":
        decided_by = "tie"
    elif result == "no result":
        decided_by = "no_result"
    elif outcome.get("method") == "Awarded":
        decided_by = "awarded"
    else:
        decided_by = None

    dates = info.get("dates") or []
    match_date = _date(dates[0]) if dates else None
    end_date = _date(dates[-1]) if dates else None
    pom = info.get("player_of_match")
    if isinstance(pom, list):
        pom = pom[0] if pom else None

    match_id = path.stem
    innings_rows: list[dict[str, Any]] = []
    delivery_rows: list[dict[str, Any]] = []
    wicket_rows: list[dict[str, Any]] = []
    match_delivery_seq = 0

    for innings_number, innings_data in enumerate(innings, start=1):
        batting_team = innings_data.get("team") or team1
        if batting_team == team1:
            bowling_team = team2
        elif batting_team == team2:
            bowling_team = team1
        else:
            bowling_team = None
        super_over = bool(innings_data.get("super_over"))
        target = innings_data.get("target") or {}
        target_runs = _int(target.get("runs")) if isinstance(target, dict) else None
        target_overs = _int(target.get("overs")) if isinstance(target, dict) else None

        totals = {
            "runs": 0,
            "wickets": 0,
            "legal_balls": 0,
            "extras": 0,
            "wides": 0,
            "noballs": 0,
            "byes": 0,
            "legbyes": 0,
            "penalty": 0,
            "fours": 0,
            "sixes": 0,
            "dot_balls": 0,
        }

        for over in innings_data.get("overs", []):
            over_number = _int(over.get("over"), 0) or 0
            over_number += 1
            for ball_in_over, ball in enumerate(over.get("deliveries", []), start=1):
                runs = ball.get("runs") or {}
                extras = ball.get("extras") or {}
                wickets = ball.get("wickets") or []

                runs_batter = _int(runs.get("batter"), 0) or 0
                runs_extras = _int(runs.get("extras"), 0) or 0
                runs_total = _int(runs.get("total"), 0) or 0
                wides = _int(extras.get("wides"), 0) or 0
                noballs = _int(extras.get("noballs"), 0) or 0
                byes = _int(extras.get("byes"), 0) or 0
                legbyes = _int(extras.get("legbyes"), 0) or 0
                penalty = _int(extras.get("penalty"), 0) or 0

                is_legal = wides == 0 and noballs == 0
                is_ball_faced = wides == 0
                is_boundary = runs_batter in (4, 6) and not bool(runs.get("non_boundary"))
                is_four = runs_batter == 4 and is_boundary
                is_six = runs_batter == 6 and is_boundary
                is_dot = is_legal and runs_total == 0
                team_wickets = sum(
                    1 for wicket in wickets if wicket.get("kind") not in NON_TEAM_WICKET_KINDS
                )

                totals["runs"] += runs_total
                totals["wickets"] += team_wickets
                totals["extras"] += runs_extras
                totals["wides"] += wides
                totals["noballs"] += noballs
                totals["byes"] += byes
                totals["legbyes"] += legbyes
                totals["penalty"] += penalty
                totals["fours"] += int(is_four)
                totals["sixes"] += int(is_six)
                totals["dot_balls"] += int(is_dot)
                if is_legal:
                    totals["legal_balls"] += 1

                batter_name = ball.get("batter")
                bowler_name = ball.get("bowler")
                non_striker_name = ball.get("non_striker")
                match_delivery_seq += 1
                delivery_id = f"{match_id}-{innings_number}-{match_delivery_seq:05d}"

                if super_over:
                    phase = "Super Over"
                elif over_number <= 6:
                    phase = "Powerplay"
                elif over_number <= 15:
                    phase = "Middle"
                else:
                    phase = "Death"

                delivery_rows.append(
                    {
                        "delivery_id": delivery_id,
                        "match_id": match_id,
                        "source": source,
                        "innings_number": innings_number,
                        "batting_team": batting_team,
                        "bowling_team": bowling_team,
                        "super_over": super_over,
                        "over_number": over_number,
                        "ball_in_over": ball_in_over,
                        "legal_ball_number": totals["legal_balls"],
                        "actual_delivery": ball.get("actual_delivery"),
                        "phase": phase,
                        "batter_id": _player_id(batter_name, registry, people_by_name),
                        "batter_name": batter_name,
                        "bowler_id": _player_id(bowler_name, registry, people_by_name),
                        "bowler_name": bowler_name,
                        "non_striker_id": _player_id(non_striker_name, registry, people_by_name),
                        "non_striker_name": non_striker_name,
                        "runs_batter": runs_batter,
                        "runs_extras": runs_extras,
                        "runs_total": runs_total,
                        "bowler_runs": runs_batter + wides + noballs,
                        "extras_wides": wides,
                        "extras_noballs": noballs,
                        "extras_byes": byes,
                        "extras_legbyes": legbyes,
                        "extras_penalty": penalty,
                        "is_legal_ball": is_legal,
                        "is_ball_faced": is_ball_faced,
                        "is_boundary": is_boundary,
                        "is_four": is_four,
                        "is_six": is_six,
                        "is_dot_ball": is_dot,
                        "is_wicket": bool(wickets),
                        "wicket_count": len(wickets),
                        "innings_runs_after": totals["runs"],
                        "innings_wickets_after": totals["wickets"],
                    }
                )

                for wicket_seq, wicket in enumerate(wickets, start=1):
                    kind = wicket.get("kind")
                    player_out = wicket.get("player_out")
                    fields = _wicket_fields(
                        wicket,
                        bowler_name=bowler_name,
                        registry=registry,
                        people_by_name=people_by_name,
                    )
                    wicket_rows.append(
                        {
                            "match_id": match_id,
                            "innings_number": innings_number,
                            "delivery_id": delivery_id,
                            "wicket_seq": wicket_seq,
                            "over_number": over_number,
                            "ball_in_over": ball_in_over,
                            "batter_id": _player_id(batter_name, registry, people_by_name),
                            "batter_name": batter_name,
                            "bowler_id": _player_id(bowler_name, registry, people_by_name),
                            "bowler_name": bowler_name,
                            "player_out_id": _player_id(player_out, registry, people_by_name),
                            "player_out_name": player_out,
                            "wicket_kind": kind,
                            "is_bowler_wicket": kind in BOWLER_WICKET_KINDS,
                            "fielder_1_id": fields["fielder_1_id"],
                            "fielder_1_name": fields["fielder_1_name"],
                            "fielder_2_id": fields["fielder_2_id"],
                            "fielder_2_name": fields["fielder_2_name"],
                            "fielder_3_id": fields["fielder_3_id"],
                            "fielder_3_name": fields["fielder_3_name"],
                            "fielder_count": fields["fielder_count"],
                            "team_wicket": kind not in NON_TEAM_WICKET_KINDS,
                            "super_over": super_over,
                        }
                    )

        innings_rows.append(
            {
                "match_id": match_id,
                "innings_number": innings_number,
                "batting_team": batting_team,
                "bowling_team": bowling_team,
                "super_over": super_over,
                "runs": totals["runs"],
                "wickets": totals["wickets"],
                "legal_balls": totals["legal_balls"],
                "overs": _overs(totals["legal_balls"]),
                "extras": totals["extras"],
                "wides": totals["wides"],
                "noballs": totals["noballs"],
                "byes": totals["byes"],
                "legbyes": totals["legbyes"],
                "penalty": totals["penalty"],
                "fours": totals["fours"],
                "sixes": totals["sixes"],
                "dot_balls": totals["dot_balls"],
                "target_runs": target_runs,
                "target_overs": target_overs,
            }
        )

    total_runs = sum(row["runs"] for row in innings_rows)
    total_wickets = sum(row["wickets"] for row in innings_rows)
    total_legal_balls = sum(row["legal_balls"] for row in innings_rows)
    total_deliveries = len(delivery_rows)
    missing = info.get("missing") or []
    if isinstance(missing, (str, dict)):
        missing = [missing]

    match_row = {
        "match_id": match_id,
        "source": source,
        "competition": event.get("name") or "Unknown",
        "stage": event.get("stage"),
        "event_match_number": _int(event.get("match_number")),
        "match_type_number": _int(info.get("match_type_number")),
        "match_type": info.get("match_type"),
        "team_type": info.get("team_type"),
        "gender": info.get("gender"),
        "season": str(info.get("season")) if info.get("season") is not None else None,
        "match_date": match_date,
        "end_date": end_date,
        "date_count": len(dates),
        "venue": info.get("venue"),
        "city": info.get("city"),
        "venue_id": venues.get(info.get("venue")) if info.get("venue") else None,
        "team1": team1,
        "team2": team2,
        "toss_winner": (info.get("toss") or {}).get("winner"),
        "toss_decision": (info.get("toss") or {}).get("decision"),
        "winner": winner,
        "outcome_type": outcome_type,
        "decided_by": decided_by,
        "win_by_runs": _int(by.get("runs")),
        "win_by_wickets": _int(by.get("wickets")),
        "method": outcome.get("method"),
        "super_over": any(bool(row["super_over"]) for row in innings_rows),
        "player_of_match": pom,
        "player_of_match_id": _player_id(pom, registry, people_by_name),
        "scheduled_overs": _int(info.get("overs")),
        "balls_per_over": _int(info.get("balls_per_over")),
        "innings_count": len(innings_rows),
        "total_runs": total_runs,
        "total_wickets": total_wickets,
        "total_legal_balls": total_legal_balls,
        "total_deliveries": total_deliveries,
        "has_missing_info": "missing" in info,
        "missing_fields": "|".join(
            (
                field
                if isinstance(field, str)
                else json.dumps(field, sort_keys=True, separators=(",", ":"))
            )
            for field in missing
        )
        or None,
    }

    return match_row, innings_rows, delivery_rows, wicket_rows


def _iter_paths(sources: Iterable[str]) -> Iterable[tuple[str, Path]]:
    for source in sources:
        directory = EXTRACTED_DIR / source
        if not directory.is_dir():
            continue
        for path in sorted(directory.glob("*.json")):
            yield source, path


def parse_all(
    *,
    sources: Sequence[str] = SOURCES,
    limit: int | None = None,
) -> dict[str, int]:
    ensure_dirs()
    people, people_by_name = _load_people()
    dim_player_path = INTERIM_DIR / "dim_player.parquet"
    pq.write_table(
        pa.Table.from_pandas(people, schema=DIM_PLAYER_SCHEMA, preserve_index=False),
        dim_player_path,
        compression="zstd",
    )

    match_rows: list[dict[str, Any]] = []
    innings_rows: list[dict[str, Any]] = []
    delivery_rows: list[dict[str, Any]] = []
    wicket_rows: list[dict[str, Any]] = []

    delivery_path = INTERIM_DIR / "fact_delivery.parquet"
    wicket_path = INTERIM_DIR / "fact_wicket.parquet"
    delivery_writer = pq.ParquetWriter(delivery_path, DELIVERY_SCHEMA, compression="zstd")
    wicket_writer = pq.ParquetWriter(wicket_path, WICKET_SCHEMA, compression="zstd")

    processed = 0
    try:
        for source, path in _iter_paths(sources):
            if limit is not None and processed >= limit:
                break
            match_row, match_innings, match_deliveries, match_wickets = parse_match(
                path, source, people_by_name
            )
            match_rows.append(match_row)
            innings_rows.extend(match_innings)
            delivery_rows.extend(match_deliveries)
            wicket_rows.extend(match_wickets)
            processed += 1

            if len(delivery_rows) >= 30_000:
                delivery_writer.write_table(_to_table(delivery_rows, DELIVERY_SCHEMA))
                wicket_writer.write_table(_to_table(wicket_rows, WICKET_SCHEMA))
                delivery_rows.clear()
                wicket_rows.clear()

            if processed % 500 == 0:
                print(f"  parsed {processed:,} matches · {len(match_rows):,} matches in memory")

        if delivery_rows:
            delivery_writer.write_table(_to_table(delivery_rows, DELIVERY_SCHEMA))
        if wicket_rows:
            wicket_writer.write_table(_to_table(wicket_rows, WICKET_SCHEMA))
    finally:
        delivery_writer.close()
        wicket_writer.close()

    _write_rows(match_rows, MATCH_SCHEMA, INTERIM_DIR / "fact_match.parquet")
    _write_rows(innings_rows, INNINGS_SCHEMA, INTERIM_DIR / "fact_innings.parquet")

    return {
        "matches": len(match_rows),
        "innings": len(innings_rows),
        "deliveries": sum(row["total_deliveries"] for row in match_rows),
        "wickets": sum(row["total_wickets"] for row in match_rows),
        "players": len(people),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Parse Cricsheet JSON into Parquet facts.")
    parser.add_argument(
        "--source",
        choices=("all", *SOURCES),
        default="all",
        help="Which competition to parse (default: all).",
    )
    parser.add_argument("--limit", type=int, default=None, help="Limit matches for a smoke test.")
    args = parser.parse_args()

    sources = SOURCES if args.source == "all" else (args.source,)
    summary = parse_all(sources=sources, limit=args.limit)
    print("\nParsed:")
    for key, value in summary.items():
        print(f"  {key:12s} {value:,}")
    print(f"\nOutput: {INTERIM_DIR}")


if __name__ == "__main__":
    main()
