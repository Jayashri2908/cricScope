"use client";

/**
 * Player analytics tabs: rolling form curves, venue splits and matchups
 * (batter vs bowler head-to-head plus record by opponent).
 */

import {
  FormBarsLineChart,
  FormRateChart,
  HorizontalBarsChart,
  buildBattingForm,
  buildBowlingForm,
  truncateLabel,
  type FormCurvePoint,
  type HorizontalBarDatum,
} from "@/components/pages/player/analysis-charts";
import styles from "@/components/pages/player/player.module.css";
import { DataTable, type Column } from "@/components/DataTable";
import { Panel } from "@/components/Panel";
import { SectionHeading } from "@/components/PageHeader";
import { SegmentedControl } from "@/components/SegmentedControl";
import { EmptyState, ErrorState, Skeleton, SkeletonLines } from "@/components/States";
import { useData } from "@/components/hooks";
import { getPlayerForm, getPlayerMatchups, getPlayerVenueSplits } from "@/lib/data";
import { fmtDec, fmtInt } from "@/lib/format";
import type {
  BattingVenueSplit,
  BowlingVenueSplit,
  MatchupRow,
  OpponentBattingSplit,
  OpponentBowlingSplit,
} from "@/lib/types";
import { useState } from "react";

type TabProps = {
  playerId: string;
  playerName: string;
  formatName: string;
  includeSuperOver: boolean;
  isBatting: boolean;
  isBowling: boolean;
};

function AnalysisLoading({ label }: { label: string }) {
  return (
    <Panel aria-busy="true">
      <div className="stack-16">
        <p className="caption-2 muted" role="status">
          {label}
        </p>
        <Skeleton style={{ width: "100%", height: 200, borderRadius: 8 }} />
        <SkeletonLines n={3} />
      </div>
    </Panel>
  );
}

const formatCount = (value: number) => value.toLocaleString("en-US");

/* ------------------------------------------------------------------ */
/* Form tab                                                            */
/* ------------------------------------------------------------------ */

function sliceRange(points: FormCurvePoint[], range: string): FormCurvePoint[] {
  if (range === "all") return points;
  const limit = Number(range);
  return points.length > limit ? points.slice(-limit) : points;
}

export function FormTab({
  playerId,
  formatName,
  includeSuperOver,
  isBatting,
  isBowling,
}: TabProps) {
  const { data, loading, error, reload } = useData(
    () => getPlayerForm(playerId, formatName, includeSuperOver),
    [playerId, formatName, includeSuperOver]
  );
  const [range, setRange] = useState("20");

  if (error) {
    return (
      <ErrorState
        title="Form curves could not be loaded"
        message={error}
        onRetry={reload}
      />
    );
  }
  if (loading || !data) return <AnalysisLoading label="Loading form curves" />;

  const batPoints = buildBattingForm(data.batting);
  const bowlPoints = buildBowlingForm(data.bowling);
  const maxLen = Math.max(batPoints.length, bowlPoints.length);
  const effectiveRange = maxLen <= 20 ? "all" : range;

  const batRuns = data.batting.reduce((sum, row) => sum + row.runs, 0);
  const batBalls = data.batting.reduce((sum, row) => sum + row.balls, 0);
  const batBaseline = batBalls > 0 ? Math.round((100 * batRuns / batBalls) * 10) / 10 : 0;
  const bowlRuns = data.bowling.reduce((sum, row) => sum + row.runs_conceded, 0);
  const bowlBalls = data.bowling.reduce((sum, row) => sum + row.legal_balls, 0);
  const bowlBaseline = bowlBalls > 0 ? Math.round((6 * bowlRuns / bowlBalls) * 100) / 100 : 0;

  const both = isBatting && isBowling;

  return (
    <div className="stack-24">
      {maxLen > 20 ? (
        <div className="spread row-wrap">
          <span className="caption-3 muted">
            Rolling window: 10 innings / spells · {maxLen} in this format
          </span>
          <SegmentedControl
            value={effectiveRange}
            onChange={setRange}
            options={[
              { value: "20", label: "Last 20" },
              { value: "40", label: "Last 40" },
              { value: "all", label: "All" },
            ]}
            ariaLabel="Form range"
          />
        </div>
      ) : null}

      {isBatting ? (
        <section className="stack-16" aria-label="Batting form">
          {both ? (
            <SectionHeading as="h3" title="Batting form" hint="Chronological innings with rolling averages" />
          ) : null}
          <div className={styles.chartGrid}>
            <Panel
              title="Runs per innings"
              hint="Bars = runs (green win, pink loss) · line = 10-innings rolling average"
            >
              {batPoints.length === 0 ? (
                <EmptyState
                  title="No batting form yet"
                  message="No batting innings for this player in the selected format."
                />
              ) : (
                <FormBarsLineChart points={sliceRange(batPoints, effectiveRange)} mode="batting" />
              )}
            </Panel>
            <Panel
              title="Rolling strike rate"
              hint="Runs per 100 balls across the last 10 innings"
            >
              {batPoints.length === 0 ? (
                <EmptyState
                  title="No strike rate trend"
                  message="No batting innings for this player in the selected format."
                />
              ) : (
                <FormRateChart
                  points={sliceRange(batPoints, effectiveRange)}
                  mode="batting"
                  baseline={batBaseline}
                />
              )}
            </Panel>
          </div>
        </section>
      ) : null}

      {isBowling ? (
        <section className="stack-16" aria-label="Bowling form">
          {both ? (
            <SectionHeading as="h3" title="Bowling form" hint="Chronological spells with rolling averages" />
          ) : null}
          <div className={styles.chartGrid}>
            <Panel
              title="Wickets per spell"
              hint="Bars = wickets (green win, pink loss) · line = 10-spell rolling average"
            >
              {bowlPoints.length === 0 ? (
                <EmptyState
                  title="No bowling form yet"
                  message="No bowling spells for this player in the selected format."
                />
              ) : (
                <FormBarsLineChart points={sliceRange(bowlPoints, effectiveRange)} mode="bowling" />
              )}
            </Panel>
            <Panel
              title="Rolling economy"
              hint="Runs per over across the last 10 spells · lower is better"
            >
              {bowlPoints.length === 0 ? (
                <EmptyState
                  title="No economy trend"
                  message="No bowling spells for this player in the selected format."
                />
              ) : (
                <FormRateChart
                  points={sliceRange(bowlPoints, effectiveRange)}
                  mode="bowling"
                  baseline={bowlBaseline}
                />
              )}
            </Panel>
          </div>
        </section>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Venues tab                                                          */
/* ------------------------------------------------------------------ */

const PINK_BAR = "#f472b6";
const LIME_BAR = "#a3e635";

function venueSubtitle(city: string | null): string | undefined {
  return city && city.trim() !== "" ? city : undefined;
}

function battingVenueBars(rows: BattingVenueSplit[]): HorizontalBarDatum[] {
  return [...rows]
    .sort((a, b) => b.runs - a.runs || b.innings - a.innings || a.venue.localeCompare(b.venue))
    .slice(0, 8)
    .map((row) => ({
      key: row.venue,
      label: truncateLabel(row.venue, 20),
      full: row.venue,
      sublabel: venueSubtitle(row.city),
      value: row.runs,
      detail: `${row.innings} inn · SR ${fmtDec(row.strike_rate, 1)} · HS ${fmtInt(row.high_score)}`,
    }));
}

function bowlingVenueBars(rows: BowlingVenueSplit[]): HorizontalBarDatum[] {
  return [...rows]
    .sort((a, b) => b.wickets - a.wickets || b.innings - a.innings || a.venue.localeCompare(b.venue))
    .slice(0, 8)
    .map((row) => ({
      key: row.venue,
      label: truncateLabel(row.venue, 20),
      full: row.venue,
      sublabel: venueSubtitle(row.city),
      value: row.wickets,
      detail: `${row.innings} inn · Econ ${fmtDec(row.economy, 2)} · ${fmtInt(row.balls)} balls`,
    }));
}

const battingVenueColumns: Column<BattingVenueSplit>[] = [
  {
    key: "venue",
    header: "Venue",
    sortValue: (row) => row.venue,
    render: (row) => (
      <div className="stack-4" style={{ gap: 2 }}>
        <span className="title-4">{row.venue}</span>
        {row.city ? <span className="caption-4 faint">{row.city}</span> : null}
      </div>
    ),
  },
  { key: "innings", header: "Inn", align: "right", render: (row) => fmtInt(row.innings), sortValue: (row) => row.innings },
  {
    key: "runs",
    header: "Runs",
    align: "right",
    render: (row) => <strong>{fmtInt(row.runs)}</strong>,
    sortValue: (row) => row.runs,
  },
  { key: "balls", header: "Balls", align: "right", render: (row) => fmtInt(row.balls), sortValue: (row) => row.balls },
  {
    key: "average",
    header: "Avg",
    align: "right",
    render: (row) => fmtDec(row.average, 1),
    sortValue: (row) => row.average ?? -1,
  },
  {
    key: "sr",
    header: "SR",
    align: "right",
    render: (row) => fmtDec(row.strike_rate, 1),
    sortValue: (row) => row.strike_rate,
  },
  {
    key: "hs",
    header: "HS",
    align: "right",
    render: (row) => fmtInt(row.high_score),
    sortValue: (row) => row.high_score,
  },
  { key: "fours", header: "4s", align: "right", render: (row) => fmtInt(row.fours), sortValue: (row) => row.fours },
  { key: "sixes", header: "6s", align: "right", render: (row) => fmtInt(row.sixes), sortValue: (row) => row.sixes },
];

const bowlingVenueColumns: Column<BowlingVenueSplit>[] = [
  {
    key: "venue",
    header: "Venue",
    sortValue: (row) => row.venue,
    render: (row) => (
      <div className="stack-4" style={{ gap: 2 }}>
        <span className="title-4">{row.venue}</span>
        {row.city ? <span className="caption-4 faint">{row.city}</span> : null}
      </div>
    ),
  },
  { key: "innings", header: "Inn", align: "right", render: (row) => fmtInt(row.innings), sortValue: (row) => row.innings },
  { key: "overs", header: "Overs", align: "right", render: (row) => row.overs, sortValue: (row) => row.balls },
  {
    key: "runs",
    header: "Runs",
    align: "right",
    render: (row) => fmtInt(row.runs_conceded),
    sortValue: (row) => row.runs_conceded,
  },
  {
    key: "wickets",
    header: "Wkts",
    align: "right",
    render: (row) => <strong>{fmtInt(row.wickets)}</strong>,
    sortValue: (row) => row.wickets,
  },
  {
    key: "economy",
    header: "Econ",
    align: "right",
    render: (row) => fmtDec(row.economy, 2),
    sortValue: (row) => row.economy,
  },
  {
    key: "average",
    header: "Avg",
    align: "right",
    render: (row) => fmtDec(row.average, 1),
    sortValue: (row) => row.average ?? -1,
  },
  {
    key: "sr",
    header: "SR",
    align: "right",
    render: (row) => fmtDec(row.strike_rate, 1),
    sortValue: (row) => row.strike_rate ?? -1,
  },
];

export function VenuesTab({
  playerId,
  formatName,
  includeSuperOver,
  isBatting,
  isBowling,
}: TabProps) {
  const { data, loading, error, reload } = useData(
    () => getPlayerVenueSplits(playerId, formatName, includeSuperOver),
    [playerId, formatName, includeSuperOver]
  );

  if (error) {
    return (
      <ErrorState
        title="Venue splits could not be loaded"
        message={error}
        onRetry={reload}
      />
    );
  }
  if (loading || !data) return <AnalysisLoading label="Loading venue splits" />;

  const both = isBatting && isBowling;

  return (
    <div className="stack-24">
      {isBatting ? (
        <section className="stack-16" aria-label="Batting by venue">
          {both ? (
            <SectionHeading
              as="h3"
              title="Batting by venue"
              hint={`${data.format} · ${data.batting.length} venues`}
            />
          ) : null}
          <div className={styles.chartGrid}>
            <Panel title="Top venues by runs" hint="Eight highest-scoring grounds">
              {data.batting.length === 0 ? (
                <EmptyState
                  title="No venue splits yet"
                  message="No batting innings at a recorded venue for this format."
                />
              ) : (
                <HorizontalBarsChart
                  data={battingVenueBars(data.batting)}
                  suffix="runs"
                  valueFormat={formatCount}
                />
              )}
            </Panel>
            <Panel title="Venue summary" hint="One row per ground · sortable columns">
              <DataTable
                columns={battingVenueColumns}
                rows={data.batting}
                rowKey={(row) => row.venue}
                compact
                maxHeight={324}
                emptyTitle="No venue splits yet"
                emptyMessage="No batting innings at a recorded venue for this format."
                ariaLabel="Batting splits by venue"
              />
            </Panel>
          </div>
        </section>
      ) : null}

      {isBowling ? (
        <section className="stack-16" aria-label="Bowling by venue">
          {both ? (
            <SectionHeading
              as="h3"
              title="Bowling by venue"
              hint={`${data.format} · ${data.bowling.length} venues`}
            />
          ) : null}
          <div className={styles.chartGrid}>
            <Panel title="Top venues by wickets" hint="Eight grounds with the most wickets">
              {data.bowling.length === 0 ? (
                <EmptyState
                  title="No venue splits yet"
                  message="No bowling spells at a recorded venue for this format."
                />
              ) : (
                <HorizontalBarsChart
                  data={bowlingVenueBars(data.bowling)}
                  suffix="wkts"
                  valueFormat={formatCount}
                  stops={["#9d174d", PINK_BAR, LIME_BAR]}
                />
              )}
            </Panel>
            <Panel title="Venue summary" hint="One row per ground · sortable columns">
              <DataTable
                columns={bowlingVenueColumns}
                rows={data.bowling}
                rowKey={(row) => row.venue}
                compact
                maxHeight={324}
                emptyTitle="No venue splits yet"
                emptyMessage="No bowling spells at a recorded venue for this format."
                ariaLabel="Bowling splits by venue"
              />
            </Panel>
          </div>
        </section>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Matchups tab                                                        */
/* ------------------------------------------------------------------ */

const matchesLabel = (n: number) => `${fmtInt(n)} ${n === 1 ? "match" : "matches"}`;

function headToHeadBars(
  rows: MatchupRow[],
  mode: "batting" | "bowling"
): HorizontalBarDatum[] {
  if (mode === "batting") {
    return [...rows]
      .sort((a, b) => b.runs - a.runs || b.balls - a.balls || a.name.localeCompare(b.name))
      .slice(0, 8)
      .map((row) => ({
        key: row.id,
        label: truncateLabel(row.name, 18),
        full: row.name,
        sublabel: `${fmtInt(row.balls)} balls faced`,
        value: row.runs,
        detail: `SR ${fmtDec(row.strike_rate, 1)} · ${row.wickets} wkts · ${matchesLabel(row.matches)}`,
      }));
  }
  return [...rows]
    .sort((a, b) => b.wickets - a.wickets || b.balls - a.balls || a.name.localeCompare(b.name))
    .slice(0, 8)
    .map((row) => ({
      key: row.id,
      label: truncateLabel(row.name, 18),
      full: row.name,
      sublabel: `${fmtInt(row.balls)} balls bowled`,
      value: row.wickets,
      detail: `Econ ${fmtDec(row.economy, 2)} · ${fmtInt(row.runs)} runs · ${matchesLabel(row.matches)}`,
    }));
}

const headToHeadBattingColumns: Column<MatchupRow>[] = [
  {
    key: "name",
    header: "Bowler",
    sortValue: (row) => row.name,
    render: (row) => <span className="title-4">{row.name}</span>,
  },
  { key: "matches", header: "Mat", align: "right", render: (row) => fmtInt(row.matches), sortValue: (row) => row.matches },
  { key: "balls", header: "Balls", align: "right", render: (row) => fmtInt(row.balls), sortValue: (row) => row.balls },
  {
    key: "runs",
    header: "Runs",
    align: "right",
    render: (row) => <strong>{fmtInt(row.runs)}</strong>,
    sortValue: (row) => row.runs,
  },
  { key: "wickets", header: "Wkts", align: "right", render: (row) => fmtInt(row.wickets), sortValue: (row) => row.wickets },
  {
    key: "average",
    header: "Avg",
    align: "right",
    render: (row) => fmtDec(row.average, 1),
    sortValue: (row) => row.average ?? -1,
  },
  {
    key: "sr",
    header: "SR",
    align: "right",
    render: (row) => fmtDec(row.strike_rate, 1),
    sortValue: (row) => row.strike_rate ?? -1,
  },
  { key: "fours", header: "4s", align: "right", render: (row) => fmtInt(row.fours), sortValue: (row) => row.fours },
  { key: "sixes", header: "6s", align: "right", render: (row) => fmtInt(row.sixes), sortValue: (row) => row.sixes },
  { key: "dots", header: "Dots", align: "right", render: (row) => fmtInt(row.dots), sortValue: (row) => row.dots },
];

const headToHeadBowlingColumns: Column<MatchupRow>[] = [
  {
    key: "name",
    header: "Batter",
    sortValue: (row) => row.name,
    render: (row) => <span className="title-4">{row.name}</span>,
  },
  { key: "matches", header: "Mat", align: "right", render: (row) => fmtInt(row.matches), sortValue: (row) => row.matches },
  { key: "balls", header: "Balls", align: "right", render: (row) => fmtInt(row.balls), sortValue: (row) => row.balls },
  {
    key: "runs",
    header: "Runs",
    align: "right",
    render: (row) => fmtInt(row.runs),
    sortValue: (row) => row.runs,
  },
  {
    key: "wickets",
    header: "Wkts",
    align: "right",
    render: (row) => <strong>{fmtInt(row.wickets)}</strong>,
    sortValue: (row) => row.wickets,
  },
  {
    key: "average",
    header: "Avg",
    align: "right",
    render: (row) => fmtDec(row.average, 1),
    sortValue: (row) => row.average ?? -1,
  },
  {
    key: "economy",
    header: "Econ",
    align: "right",
    render: (row) => fmtDec(row.economy, 2),
    sortValue: (row) => row.economy,
  },
  {
    key: "sr",
    header: "SR",
    align: "right",
    render: (row) => fmtDec(row.strike_rate, 1),
    sortValue: (row) => row.strike_rate ?? -1,
  },
  { key: "dots", header: "Dots", align: "right", render: (row) => fmtInt(row.dots), sortValue: (row) => row.dots },
];

const opponentBattingColumns: Column<OpponentBattingSplit>[] = [
  {
    key: "opponent",
    header: "Opponent",
    sortValue: (row) => row.opponent,
    render: (row) => <span className="title-4">{row.opponent}</span>,
  },
  { key: "matches", header: "Mat", align: "right", render: (row) => fmtInt(row.matches), sortValue: (row) => row.matches },
  { key: "innings", header: "Inn", align: "right", render: (row) => fmtInt(row.innings), sortValue: (row) => row.innings },
  {
    key: "runs",
    header: "Runs",
    align: "right",
    render: (row) => <strong>{fmtInt(row.runs)}</strong>,
    sortValue: (row) => row.runs,
  },
  { key: "balls", header: "Balls", align: "right", render: (row) => fmtInt(row.balls), sortValue: (row) => row.balls },
  {
    key: "average",
    header: "Avg",
    align: "right",
    render: (row) => fmtDec(row.average, 1),
    sortValue: (row) => row.average ?? -1,
  },
  {
    key: "sr",
    header: "SR",
    align: "right",
    render: (row) => fmtDec(row.strike_rate, 1),
    sortValue: (row) => row.strike_rate,
  },
  {
    key: "hs",
    header: "HS",
    align: "right",
    render: (row) => fmtInt(row.high_score),
    sortValue: (row) => row.high_score,
  },
];

const opponentBowlingColumns: Column<OpponentBowlingSplit>[] = [
  {
    key: "opponent",
    header: "Opponent",
    sortValue: (row) => row.opponent,
    render: (row) => <span className="title-4">{row.opponent}</span>,
  },
  { key: "matches", header: "Mat", align: "right", render: (row) => fmtInt(row.matches), sortValue: (row) => row.matches },
  { key: "innings", header: "Inn", align: "right", render: (row) => fmtInt(row.innings), sortValue: (row) => row.innings },
  { key: "overs", header: "Overs", align: "right", render: (row) => row.overs, sortValue: (row) => row.balls },
  {
    key: "runs",
    header: "Runs",
    align: "right",
    render: (row) => fmtInt(row.runs_conceded),
    sortValue: (row) => row.runs_conceded,
  },
  {
    key: "wickets",
    header: "Wkts",
    align: "right",
    render: (row) => <strong>{fmtInt(row.wickets)}</strong>,
    sortValue: (row) => row.wickets,
  },
  {
    key: "economy",
    header: "Econ",
    align: "right",
    render: (row) => fmtDec(row.economy, 2),
    sortValue: (row) => row.economy,
  },
  {
    key: "average",
    header: "Avg",
    align: "right",
    render: (row) => fmtDec(row.average, 1),
    sortValue: (row) => row.average ?? -1,
  },
  {
    key: "sr",
    header: "SR",
    align: "right",
    render: (row) => fmtDec(row.strike_rate, 1),
    sortValue: (row) => row.strike_rate ?? -1,
  },
];

export function MatchupsTab({
  playerId,
  playerName,
  formatName,
  includeSuperOver,
  isBatting,
  isBowling,
}: TabProps) {
  const { data, loading, error, reload } = useData(
    () => getPlayerMatchups(playerId, formatName, includeSuperOver),
    [playerId, formatName, includeSuperOver]
  );

  if (error) {
    return (
      <ErrorState
        title="Matchups could not be loaded"
        message={error}
        onRetry={reload}
      />
    );
  }
  if (loading || !data) return <AnalysisLoading label="Loading matchups" />;

  const both = isBatting && isBowling;

  return (
    <div className="stack-24">
      {isBatting ? (
        <section className="stack-16" aria-label="Batter matchups">
          {both ? (
            <SectionHeading
              as="h3"
              title="As a batter"
              hint="Head-to-head against bowlers and record by opponent"
            />
          ) : null}
          <div className={styles.chartGrid}>
            <Panel
              title="Runs vs bowlers"
              hint={`Top eight bowlers by runs conceded to ${playerName}`}
            >
              {data.batting.length === 0 ? (
                <EmptyState
                  title="No head-to-head data"
                  message="No ball-by-ball batting matchups for this format yet."
                />
              ) : (
                <HorizontalBarsChart
                  data={headToHeadBars(data.batting, "batting")}
                  suffix="runs"
                  valueFormat={formatCount}
                />
              )}
            </Panel>
            <Panel
              title="Batter vs bowler"
              hint={`${playerName} against bowlers · top 40 by balls faced · sortable`}
            >
              <DataTable
                columns={headToHeadBattingColumns}
                rows={data.batting}
                rowKey={(row) => row.id}
                compact
                maxHeight={324}
                emptyTitle="No head-to-head data"
                emptyMessage="No ball-by-ball batting matchups for this format yet."
                ariaLabel="Batter versus bowler head to head"
              />
            </Panel>
          </div>
          <Panel
            title="Batting by opponent"
            hint={`${data.format} · record against each team · ${data.batting_opponents.length} opponents`}
          >
            <DataTable
              columns={opponentBattingColumns}
              rows={data.batting_opponents}
              rowKey={(row) => row.opponent}
              compact
              maxHeight={360}
              emptyTitle="No opponent splits yet"
              emptyMessage="No batting innings against recorded opponents for this format."
              ariaLabel="Batting splits by opponent"
            />
          </Panel>
        </section>
      ) : null}

      {isBowling ? (
        <section className="stack-16" aria-label="Bowler matchups">
          {both ? (
            <SectionHeading
              as="h3"
              title="As a bowler"
              hint="Head-to-head against batters and record by opponent"
            />
          ) : null}
          <div className={styles.chartGrid}>
            <Panel
              title="Wickets vs batters"
              hint={`Top eight batters dismissed by ${playerName}`}
            >
              {data.bowling.length === 0 ? (
                <EmptyState
                  title="No head-to-head data"
                  message="No ball-by-ball bowling matchups for this format yet."
                />
              ) : (
                <HorizontalBarsChart
                  data={headToHeadBars(data.bowling, "bowling")}
                  suffix="wkts"
                  valueFormat={formatCount}
                  stops={["#9d174d", PINK_BAR, LIME_BAR]}
                />
              )}
            </Panel>
            <Panel
              title="Bowler vs batter"
              hint={`${playerName} against batters · top 40 by balls bowled · sortable`}
            >
              <DataTable
                columns={headToHeadBowlingColumns}
                rows={data.bowling}
                rowKey={(row) => row.id}
                compact
                maxHeight={324}
                emptyTitle="No head-to-head data"
                emptyMessage="No ball-by-ball bowling matchups for this format yet."
                ariaLabel="Bowler versus batter head to head"
              />
            </Panel>
          </div>
          <Panel
            title="Bowling by opponent"
            hint={`${data.format} · record against each team · ${data.bowling_opponents.length} opponents`}
          >
            <DataTable
              columns={opponentBowlingColumns}
              rows={data.bowling_opponents}
              rowKey={(row) => row.opponent}
              compact
              maxHeight={360}
              emptyTitle="No opponent splits yet"
              emptyMessage="No bowling spells against recorded opponents for this format."
              ariaLabel="Bowling splits by opponent"
            />
          </Panel>
        </section>
      ) : null}
    </div>
  );
}
