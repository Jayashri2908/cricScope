"""Match scorecard page for the Option C interface."""

from __future__ import annotations

import streamlit as st
from components.layout import demo_banner, kpi_grid, section_header, topbar
from utils.data import FORMATS, LEAGUE_FILTER, LEAGUE_LABELS, get_match, is_demo, list_matches
from utils.format import esc, fmt_dec, fmt_int, score

LEAGUES = {name: LEAGUE_FILTER[name] for name in FORMATS}


def _first(value) -> str | None:
    if isinstance(value, list):
        return value[0] if value else None
    return value


def _label(row: dict) -> str:
    date = str(row.get("match_date", ""))[:10]
    return f"{date} · {row['team1']} vs {row['team2']} · {row.get('competition') or 'T20'}"


def _scoreline(runs, wickets, overs) -> str:
    return f"{fmt_int(runs)}/{fmt_int(wickets)} ({esc(overs)})"


def _batting_table(rows: list[dict], team: str) -> str:
    body = []
    for row in rows:
        dismissal = row.get("_dismissal", "")
        body.append(
            "<tr>"
            f'<td class="opp"><strong>{esc(row["player_name"])}</strong></td>'
            f'<td class="muted">{esc(dismissal)}</td>'
            f'<td class="strong">{score(row["runs"], bool(row["not_out"]))}</td>'
            f'<td>{fmt_int(row["balls_faced"])}</td>'
            f'<td>{fmt_int(row["fours"])}</td>'
            f'<td>{fmt_int(row["sixes"])}</td>'
            f'<td>{fmt_dec(row["strike_rate"])}</td>'
            "</tr>"
        )
    return (
        '<div class="table-wrap"><table class="t20-table"><thead><tr>'
        "<th>Batter</th><th>Dismissal</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th>"
        f'</tr></thead><tbody>{"".join(body)}</tbody></table></div>'
    )


def _bowling_table(rows: list[dict]) -> str:
    body = []
    for row in rows:
        body.append(
            "<tr>"
            f'<td class="opp"><strong>{esc(row["bowler_name"])}</strong></td>'
            f'<td>{esc(row["overs"])}</td>'
            f'<td>{fmt_int(row["maidens"])}</td>'
            f'<td>{fmt_int(row["runs_conceded"])}</td>'
            f'<td class="strong">{fmt_int(row["wickets"])}</td>'
            f'<td>{fmt_dec(row["economy"], 2)}</td>'
            f'<td>{fmt_int(row["dot_balls"])}</td>'
            "</tr>"
        )
    return (
        '<div class="table-wrap"><table class="t20-table"><thead><tr>'
        "<th>Bowler</th><th>O</th><th>M</th><th>R</th><th>W</th><th>Econ</th><th>Dots</th>"
        f'</tr></thead><tbody>{"".join(body)}</tbody></table></div>'
    )


def _innings_block(match: dict, innings: dict) -> None:
    number = innings["innings_number"]
    batting = [row for row in match["batting"] if row["innings_number"] == number]
    bowling = [row for row in match["bowling"] if row["innings_number"] == number]
    fow = [row for row in match["wickets"] if row["innings_number"] == number]
    partnerships = [row for row in match["partnerships"] if row["innings_number"] == number]
    team = innings["batting_team"]

    st.markdown(
        f"""
        <div class="section-head" style="margin-top:4px;">
          <h2>{esc(team)} <span class="grad">{_scoreline(innings["runs"], innings["wickets"], innings["overs"])}</span></h2>
          <p>{fmt_int(innings["legal_balls"])} legal balls · {fmt_int(innings["fours"])} fours · {fmt_int(innings["sixes"])} sixes · {fmt_int(innings["dot_balls"])} dots</p>
        </div>
        """,
        unsafe_allow_html=True,
    )

    for row in batting:
        row["_dismissal"] = _dismissal_text(row)
    st.markdown(_batting_table(batting, team), unsafe_allow_html=True)

    extras = (
        f"Extras <strong>{fmt_int(innings['extras'])}</strong> "
        f"(b {fmt_int(innings['byes'])}, lb {fmt_int(innings['legbyes'])}, "
        f"w {fmt_int(innings['wides'])}, nb {fmt_int(innings['noballs'])}, p {fmt_int(innings['penalty'])})"
    )
    st.markdown(f'<p class="muted" style="margin:6px 0 14px;">{extras}</p>', unsafe_allow_html=True)

    batting_ids = {row["player_id"] for row in batting}
    did_not_bat = [
        player["player_name"]
        for player in match["players"]
        if player["team"] == team and player["player_id"] not in batting_ids
    ]
    if did_not_bat:
        st.markdown(
            f'<p class="muted" style="margin:-4px 0 14px;">Did not bat: {esc(", ".join(did_not_bat))}</p>',
            unsafe_allow_html=True,
        )

    section_header("Bowling", f"{innings['bowling_team']} attack")
    st.markdown(_bowling_table(bowling), unsafe_allow_html=True)

    left, right = st.columns(2)
    with left:
        with st.container(border=True):
            section_header("Fall of wickets", "Score at each dismissal", card=True)
            rows = []
            for row in fow:
                rows.append(
                    "<tr>"
                    f'<td class="muted">{fmt_int(row["innings_wickets_after"])}</td>'
                    f'<td class="strong">{fmt_int(row["innings_runs_after"])}-{fmt_int(row["innings_wickets_after"])}</td>'
                    f'<td class="opp">{esc(row["player_out_name"])}</td>'
                    f'<td class="muted">{fmt_int(row["over_number"])}.{fmt_int(row["ball_in_over"])} ov</td>'
                    "</tr>"
                )
            if rows:
                st.markdown(
                    '<div class="table-wrap"><table class="t20-table"><thead><tr><th>#</th><th>Score</th><th>Batter</th><th>Over</th></tr></thead>'
                    f'<tbody>{"".join(rows)}</tbody></table></div>',
                    unsafe_allow_html=True,
                )
            else:
                st.caption("No wickets fell.")
    with right:
        with st.container(border=True):
            section_header("Partnerships", "Runs added by each pair", card=True)
            rows = []
            for row in partnerships:
                rows.append(
                    "<tr>"
                    f'<td class="muted">{fmt_int(row["wicket_no"])}</td>'
                    f'<td class="opp">{esc(row["p1_name"])} &amp; {esc(row["p2_name"])}</td>'
                    f'<td class="strong">{fmt_int(row["runs"])}</td>'
                    f'<td class="muted">{fmt_int(row["balls"])} balls</td>'
                    "</tr>"
                )
            if rows:
                st.markdown(
                    '<div class="table-wrap"><table class="t20-table"><thead><tr><th>Wkt</th><th>Pair</th><th>Runs</th><th>Balls</th></tr></thead>'
                    f'<tbody>{"".join(rows)}</tbody></table></div>',
                    unsafe_allow_html=True,
                )
            else:
                st.caption("No partnership data.")


def _dismissal_text(row: dict) -> str:
    if row.get("retired_hurt"):
        return "retired hurt"
    if row.get("retired_not_out"):
        return "retired not out"
    if row.get("not_out") or not row.get("is_out"):
        return "not out"
    kind = str(row.get("dismissal_kind") or "out").lower()
    bowler = row.get("bowler_name") or ""
    fielder = row.get("fielder_name") or ""
    if kind == "caught":
        return f"c {fielder} b {bowler}".strip() if fielder else f"c b {bowler}".strip()
    if kind == "caught and bowled":
        return f"c & b {bowler}".strip()
    if kind == "bowled":
        return f"b {bowler}".strip()
    if kind == "lbw":
        return f"lbw b {bowler}".strip()
    if kind == "stumped":
        return f"st {fielder} b {bowler}".strip()
    if kind == "run out":
        return f"run out ({fielder})".strip() if fielder else "run out"
    if kind == "hit wicket":
        return f"hit wicket b {bowler}".strip()
    if kind == "retired out":
        return "retired out"
    if kind == "obstructing the field":
        return "obstructing the field"
    return kind.title()


topbar("Match scorecard")
if is_demo():
    demo_banner()

st.markdown(
    """
    <div class="home-hero" style="grid-template-columns:1fr;padding:24px 26px;">
      <div class="hero-copy">
        <div class="eyebrow">Match centre · ball by ball</div>
        <h1 style="font-size:clamp(1.8rem,3.2vw,2.6rem);margin-bottom:8px;">Read the <span class="grad">whole match.</span></h1>
        <p class="subtitle">Every innings, dismissal, spell, fall of wicket and partnership from the Cricsheet ball-by-ball record. Search by team, competition or venue.</p>
      </div>
    </div>
    """,
    unsafe_allow_html=True,
)

filters = st.columns([1, 2])
with filters[0]:
    competition = st.segmented_control("Competition", list(LEAGUES.keys()), default="All T20s", key="match-league") or "All T20s"
with filters[1]:
    query = st.text_input("Search matches", placeholder="Team, competition or venue")

rows = list_matches(LEAGUES[competition], query, 60)
requested = _first(st.query_params.get("match")) or st.session_state.pop("pending_match", None)
if requested and _first(st.query_params.get("match")) != requested:
    st.query_params["match"] = requested
if requested and all(row["match_id"] != requested for row in rows):
    linked = get_match(requested)
    if linked:
        rows = [linked, *rows]
if not rows:
    st.info("No matches match that filter.")
    st.stop()

labels = {row["match_id"]: _label(row) for row in rows}
options = list(labels)
default_index = options.index(requested) if requested in options else 0
match_id = st.selectbox("Match", options, index=default_index, format_func=lambda key: labels[key])
match = get_match(match_id)
if not match:
    st.warning("That match could not be loaded.")
    st.stop()

result = "No result"
if match.get("winner"):
    margin = ""
    if match.get("win_by_runs"):
        margin = f" by {fmt_int(match['win_by_runs'])} runs"
    elif match.get("win_by_wickets"):
        margin = f" by {fmt_int(match['win_by_wickets'])} wickets"
    result = f"{match['winner']} won{margin}"
elif match.get("outcome_type") == "tie":
    result = "Match tied"

date = str(match.get("match_date", ""))[:10]
venue = match.get("venue") or ""
city = match.get("city") or ""
stage = match.get("stage") or match.get("competition") or ""
chips = (
    f'<span class="chip active">{esc(result)}</span>'
    f'<span class="chip">Toss: {esc(match.get("toss_winner") or "—")} ({esc(match.get("toss_decision") or "—")})</span>'
    f'<span class="chip">{esc(LEAGUE_LABELS.get(match.get("league_id", ""), match.get("league_id", "")))}</span>'
)
if match.get("super_over"):
    chips += '<span class="chip">Super Over</span>'

st.markdown(
    f"""
    <div class="player-hero" style="grid-template-columns:1.4fr auto;">
      <div class="hero-copy">
        <div class="eyebrow">{esc(stage)} · {esc(date)}</div>
        <h1 style="font-size:clamp(1.5rem,2.6vw,2.1rem);">{esc(match["team1"])} <span class="grad">vs</span> {esc(match["team2"])}</h1>
        <p class="subtitle">{esc(venue)}{", " + esc(city) if city and city not in venue else ""}</p>
        <div class="chips">{chips}</div>
      </div>
      <div class="hero-stat">
        <span class="label">{esc(match["team1"])}</span>
        <span class="value" style="font-size:1.35rem;">{_scoreline(match["team1_runs"], match["team1_wickets"], match["team1_overs"])}</span>
        <span class="delta">{esc(match["team2"])} {_scoreline(match["team2_runs"], match["team2_wickets"], match["team2_overs"])}</span>
      </div>
    </div>
    """,
    unsafe_allow_html=True,
)

kpi_grid(
    [
        {"label": "POTM", "value": match.get("player_of_match") or "—", "sub": "player of the match", "small": True},
        {"label": "Innings", "value": fmt_int(len(match["innings"])), "sub": "including Super Over" if match.get("super_over") else "regulation"},
        {"label": "Wickets", "value": fmt_int(len(match["wickets"])), "sub": "team wickets, incl. SO" if match.get("super_over") else "team wickets"},
        {"label": "Partnerships", "value": fmt_int(len(match["partnerships"])), "sub": "pairs used" if not match.get("super_over") else "incl. Super Over"},
    ]
)

for innings in match["innings"]:
    st.markdown("<div style='height:8px;'></div>", unsafe_allow_html=True)
    _innings_block(match, innings)
