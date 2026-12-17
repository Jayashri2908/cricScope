"use client";

import { ResultChip } from "@/components/Badge";
import { DataTable, type Column } from "@/components/DataTable";
import { Panel } from "@/components/Panel";
import { fmtDec, fmtInt } from "@/lib/format";
import type { TeamBattingRow, TeamBowlingRow, TeamRecentMatch } from "@/lib/types";

const battingColumns: Column<TeamBattingRow>[] = [
  {
    key: "player",
    header: "Player",
    render: (row) => <strong>{row.player_name}</strong>,
  },
  {
    key: "innings",
    header: "Inns",
    align: "right",
    render: (row) => <span className="num">{fmtInt(row.innings)}</span>,
  },
  {
    key: "runs",
    header: "Runs",
    align: "right",
    render: (row) => <strong className="num">{fmtInt(row.runs)}</strong>,
  },
  {
    key: "average",
    header: "Avg",
    align: "right",
    render: (row) => (
      <span className="num">
        {fmtDec(row.dismissals > 0 ? row.runs / row.dismissals : row.runs, 2)}
      </span>
    ),
  },
  {
    key: "sr",
    header: "SR",
    align: "right",
    render: (row) => (
      <span className="num">{fmtDec(row.balls > 0 ? (row.runs * 100) / row.balls : 0, 1)}</span>
    ),
  },
  {
    key: "hs",
    header: "HS",
    align: "right",
    render: (row) => <span className="num">{fmtInt(row.high_score)}</span>,
  },
];

const bowlingColumns: Column<TeamBowlingRow>[] = [
  {
    key: "player",
    header: "Player",
    render: (row) => <strong>{row.player_name}</strong>,
  },
  {
    key: "innings",
    header: "Inns",
    align: "right",
    render: (row) => <span className="num">{fmtInt(row.innings)}</span>,
  },
  {
    key: "wickets",
    header: "Wkts",
    align: "right",
    render: (row) => <strong className="num">{fmtInt(row.wickets)}</strong>,
  },
  {
    key: "econ",
    header: "Econ",
    align: "right",
    render: (row) => (
      <span className="num">
        {fmtDec(row.balls > 0 ? (row.runs_conceded * 6) / row.balls : 0, 2)}
      </span>
    ),
  },
  {
    key: "average",
    header: "Avg",
    align: "right",
    render: (row) => (
      <span className="num">{fmtDec(row.wickets > 0 ? row.runs_conceded / row.wickets : 0, 2)}</span>
    ),
  },
  {
    key: "sr",
    header: "SR",
    align: "right",
    render: (row) => (
      <span className="num">{fmtDec(row.wickets > 0 ? row.balls / row.wickets : 0, 1)}</span>
    ),
  },
];

function recentSide(row: TeamRecentMatch, team: string) {
  const ownIsTeam1 = row.team1 === team;
  const ownRuns = ownIsTeam1 ? row.team1_runs : row.team2_runs;
  const ownWickets = ownIsTeam1 ? row.team1_wickets : row.team2_wickets;
  const otherRuns = ownIsTeam1 ? row.team2_runs : row.team1_runs;
  const otherWickets = ownIsTeam1 ? row.team2_wickets : row.team1_wickets;
  const opponent = ownIsTeam1 ? row.team2 : row.team1;
  const token =
    row.winner === team
      ? "W"
      : row.winner
        ? "L"
        : !row.winner && row.outcome_type === "tie"
          ? "T"
          : "N";
  return { ownRuns, ownWickets, otherRuns, otherWickets, opponent, token };
}

function recentColumns(team: string): Column<TeamRecentMatch>[] {
  return [
    {
      key: "date",
      header: "Date",
      render: (row) => <span className="num">{row.match_date.slice(0, 10)}</span>,
    },
    {
      key: "opponent",
      header: "Opponent",
      render: (row) => <strong>{recentSide(row, team).opponent}</strong>,
    },
    {
      key: "for",
      header: "For",
      align: "right",
      render: (row) => {
        const side = recentSide(row, team);
        return (
          <span className="num">
            {fmtInt(side.ownRuns)}/{fmtInt(side.ownWickets)}
          </span>
        );
      },
    },
    {
      key: "against",
      header: "Against",
      align: "right",
      render: (row) => {
        const side = recentSide(row, team);
        return (
          <span className="num">
            {fmtInt(side.otherRuns)}/{fmtInt(side.otherWickets)}
          </span>
        );
      },
    },
    {
      key: "result",
      header: "Result",
      align: "center",
      render: (row) => <ResultChip result={recentSide(row, team).token} />,
    },
    {
      key: "competition",
      header: "Competition",
      render: (row) => <span className="caption-2 muted">{row.competition || "T20"}</span>,
    },
  ];
}

export function RunScorersPanel({ rows }: { rows: TeamBattingRow[] }) {
  return (
    <Panel title="Leading run scorers" hint="Cricsheet covered totals for this team">
      <DataTable
        columns={battingColumns}
        rows={rows}
        rowKey={(row) => row.player_id}
        ariaLabel="Leading run scorers for this team"
        emptyTitle="No batting data yet"
        emptyMessage="Batting data for this side has not been imported into this checkout."
      />
    </Panel>
  );
}

export function WicketTakersPanel({ rows }: { rows: TeamBowlingRow[] }) {
  return (
    <Panel title="Leading wicket takers" hint="Cricsheet covered totals for this team">
      <DataTable
        columns={bowlingColumns}
        rows={rows}
        rowKey={(row) => row.player_id}
        ariaLabel="Leading wicket takers for this team"
        emptyTitle="No bowling data yet"
        emptyMessage="Bowling data for this side has not been imported into this checkout."
      />
    </Panel>
  );
}

export function RecentResultsPanel({ team, rows }: { team: string; rows: TeamRecentMatch[] }) {
  return (
    <Panel title="Recent results" hint="Newest first">
      <DataTable
        columns={recentColumns(team)}
        rows={rows}
        rowKey={(row) => row.match_id}
        ariaLabel="Recent results for this team"
        emptyTitle="No results yet"
        emptyMessage="Covered results for this side have not been imported into this checkout."
      />
    </Panel>
  );
}
