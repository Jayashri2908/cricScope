"use client";

import { DataTable, type Column } from "@/components/DataTable";
import { Panel } from "@/components/Panel";
import { toFloat, toInt } from "@/lib/data";
import { fmtDec, fmtInt, score } from "@/lib/format";
import type { BattingRow, BowlingRow, InningsRow, MatchDetail, WicketRow, PartnershipRow } from "@/lib/types";
import { dismissalText, isTrue, str, titleCase } from "./helpers";

function wicketDetail(row: WicketRow): string {
  const kind = (str(row.wicket_kind) || "out").toLowerCase();
  const bowler = str(row.bowler_name).trim();
  const fielder = str(row.fielder_1_name).trim();
  if (kind === "caught") return `c ${fielder ? `${fielder} ` : ""}b ${bowler}`.trim();
  if (kind === "caught and bowled") return `c & b ${bowler}`.trim();
  if (kind === "bowled") return `b ${bowler}`.trim();
  if (kind === "lbw") return `lbw b ${bowler}`.trim();
  if (kind === "stumped") return `st ${fielder} b ${bowler}`.trim();
  if (kind === "run out") return fielder ? `run out (${fielder})` : "run out";
  if (kind === "hit wicket") return `hit wicket b ${bowler}`.trim();
  return titleCase(kind);
}
import styles from "./scorecard.module.css";

type InningsBlockProps = {
  innings: InningsRow;
  match: MatchDetail;
};

const battingColumns: Column<BattingRow>[] = [
  {
    key: "batter",
    header: "Batter",
    render: (row) => <strong>{str(row.player_name)}</strong>,
  },
  {
    key: "dismissal",
    header: "Dismissal",
    width: "38%",
    render: (row) => <span className="caption-2 muted">{dismissalText(row)}</span>,
  },
  {
    key: "runs",
    header: "R",
    align: "right",
    render: (row) => <span className="num">{score(toInt(row.runs), isTrue(row.not_out))}</span>,
  },
  {
    key: "balls",
    header: "B",
    align: "right",
    render: (row) => <span className="num">{fmtInt(toInt(row.balls_faced))}</span>,
  },
  {
    key: "fours",
    header: "4s",
    align: "right",
    render: (row) => <span className="num">{fmtInt(toInt(row.fours))}</span>,
  },
  {
    key: "sixes",
    header: "6s",
    align: "right",
    render: (row) => <span className="num">{fmtInt(toInt(row.sixes))}</span>,
  },
  {
    key: "sr",
    header: "SR",
    align: "right",
    render: (row) => <span className="num">{fmtDec(toFloat(row.strike_rate), 1)}</span>,
  },
];

const bowlingColumns: Column<BowlingRow>[] = [
  {
    key: "bowler",
    header: "Bowler",
    render: (row) => <strong>{str(row.bowler_name)}</strong>,
  },
  {
    key: "overs",
    header: "O",
    align: "right",
    render: (row) => <span className="num">{fmtDec(toFloat(row.overs), 1)}</span>,
  },
  {
    key: "maidens",
    header: "M",
    align: "right",
    render: (row) => <span className="num">{fmtInt(toInt(row.maidens))}</span>,
  },
  {
    key: "runs",
    header: "R",
    align: "right",
    render: (row) => <span className="num">{fmtInt(toInt(row.runs_conceded))}</span>,
  },
  {
    key: "wickets",
    header: "W",
    align: "right",
    render: (row) => (
      <strong className="num">{fmtInt(toInt(row.wickets))}</strong>
    ),
  },
  {
    key: "econ",
    header: "Econ",
    align: "right",
    render: (row) => <span className="num">{fmtDec(toFloat(row.economy), 2)}</span>,
  },
  {
    key: "dots",
    header: "Dots",
    align: "right",
    render: (row) => <span className="num">{fmtInt(toInt(row.dot_balls))}</span>,
  },
];

const partnershipColumns: Column<PartnershipRow>[] = [
  {
    key: "wicket",
    header: "Wkt",
    align: "right",
    render: (row) => <span className="num">{fmtInt(row.wicket_no)}</span>,
  },
  {
    key: "pair",
    header: "Pair",
    render: (row) => (
      <span>
        <strong>{row.p1_name}</strong> {" & "}
        <strong>{row.p2_name}</strong>
      </span>
    ),
  },
  {
    key: "runs",
    header: "Runs",
    align: "right",
    render: (row) => <span className="num">{fmtInt(row.runs)}</span>,
  },
  {
    key: "balls",
    header: "Balls",
    align: "right",
    render: (row) => <span className="num">{fmtInt(row.balls)}</span>,
  },
];

export function InningsBlock({ innings, match }: InningsBlockProps) {
  const inningsNumber = innings.innings_number;
  const battingRows = match.batting.filter((row) => row.innings_number === inningsNumber);
  const bowlingRows = match.bowling.filter((row) => row.innings_number === inningsNumber);
  const fowRows = match.wickets.filter((row) => row.innings_number === inningsNumber);
  const partnershipRows = match.partnerships.filter((row) => row.innings_number === inningsNumber);

  const battingTeam = str(innings.batting_team);
  const bowlingTeam = str(innings.bowling_team);
  const battedIds = new Set(battingRows.map((row) => row.player_id));
  const didNotBat = match.players.filter(
    (player) => player.team === battingTeam && !battedIds.has(player.player_id),
  );

  const runs = typeof innings.runs === "number" ? innings.runs : null;
  const wickets = typeof innings.wickets === "number" ? innings.wickets : null;
  const overs = typeof innings.overs === "number" ? innings.overs : null;
  const scoreText = runs === null ? "—" : `${fmtInt(runs)}/${fmtInt(wickets ?? 0)}`;

  const statsText = `${fmtInt(toInt(innings.legal_balls))} legal balls · ${fmtInt(
    toInt(innings.fours),
  )} fours · ${fmtInt(toInt(innings.sixes))} sixes · ${fmtInt(toInt(innings.dot_balls))} dots`;

  const extrasKnown = innings.extras !== null && innings.extras !== undefined;

  return (
    <section className="stack-16" aria-label={`${battingTeam} innings ${inningsNumber}`}>
      <div className={styles.inningsHead}>
        <div className="stack-4">
          <span className={styles.inningsKicker}>
            {inningsNumber === 1 ? "First innings" : inningsNumber === 2 ? "Second innings" : `Innings ${inningsNumber}`}
          </span>
          <h3 className="title-2">
            {battingTeam}{" "}
            <span className={`num ${styles.inningsScore}`}>{scoreText}</span>
            {overs !== null ? <span className={styles.inningsOvers}> ({overs} ov)</span> : null}
          </h3>
          <p className="caption-3 muted">{statsText}</p>
        </div>
      </div>

      <DataTable
        columns={battingColumns}
        rows={battingRows}
        rowKey={(row, index) => `${row.player_id}-${index}`}
        ariaLabel={`Batting scorecard for ${battingTeam} innings ${inningsNumber}`}
        emptyTitle="No batting rows"
        emptyMessage="No ball by ball batting data was recorded for this innings."
      />

      {extrasKnown ? (
        <p className="caption-2 faint">
          Extras {fmtInt(toInt(innings.extras))} (b {fmtInt(toInt(innings.byes))}, lb{" "}
          {fmtInt(toInt(innings.legbyes))}, w {fmtInt(toInt(innings.wides))}, nb{" "}
          {fmtInt(toInt(innings.noballs))}, p {fmtInt(toInt(innings.penalty))})
        </p>
      ) : null}

      {didNotBat.length > 0 ? (
        <p className="body-3 muted">
          Did not bat: {didNotBat.map((player) => player.player_name).join(", ")}
        </p>
      ) : null}

      <div className="stack-8">
        <h4 className="title-4">{bowlingTeam} attack</h4>
        <DataTable
          columns={bowlingColumns}
          rows={bowlingRows}
          rowKey={(row, index) => `${row.player_id}-${index}`}
          ariaLabel={`Bowling figures for ${bowlingTeam} in innings ${inningsNumber}`}
          emptyTitle="No bowling rows"
          emptyMessage="No ball by ball bowling data was recorded for this innings."
        />
      </div>

      <div className="grid grid-2">
        <Panel title="Fall of wickets" hint="Score at each dismissal · newest last" level={2} headingLevel={4}>
          {fowRows.length > 0 ? (
            <ol
              className={styles.fowList}
              aria-label={`Fall of wickets for ${battingTeam} innings ${inningsNumber}`}
            >
              {fowRows.map((row, index) => (
                <li className={styles.fowCard} key={`${row.wicket_seq}-${index}`}>
                  <span className={styles.fowSeq}>
                    Wicket {fmtInt(toInt(row.innings_wickets_after))}
                  </span>
                  <strong className={`num ${styles.fowScore}`}>
                    {toInt(row.innings_runs_after)}-{toInt(row.innings_wickets_after)}
                  </strong>
                  <span className={styles.fowBatter}>{str(row.player_out_name) || "—"}</span>
                  <span className={styles.fowMeta}>
                    {wicketDetail(row)} · {toInt(row.over_number)}.{toInt(row.ball_in_over)} ov
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="caption-2 faint">No wickets fell.</p>
          )}
        </Panel>
        <Panel title="Partnerships" hint="Runs added by each pair" level={2} headingLevel={4}>
          {partnershipRows.length > 0 ? (
            <DataTable
              columns={partnershipColumns}
              rows={partnershipRows}
              rowKey={(row, index) => `${row.wicket_no}-${index}`}
              ariaLabel={`Partnerships for ${battingTeam} innings ${inningsNumber}`}
              compact
              emptyTitle="No partnership data"
              emptyMessage="No partnership data."
            />
          ) : (
            <p className="caption-2 faint">No partnership data.</p>
          )}
        </Panel>
      </div>
    </section>
  );
}
