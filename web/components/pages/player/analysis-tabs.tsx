"use client";

/**
 * Player analytics tabs: rolling form curves, venue splits and matchups
 * (batter vs bowler head-to-head plus record by opponent).
 */

import { useState, type ReactNode } from "react";
import {
  CaretRight,
  ChartLineUp,
  Crosshair,
  MapPin,
} from "@phosphor-icons/react/dist/ssr";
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
import { InsightHeader, type InsightMetric } from "@/components/pages/player/insight-header";
import styles from "@/components/pages/player/player.module.css";
import { DataTable, type Column } from "@/components/DataTable";
import { Panel } from "@/components/Panel";
import { SectionHeading } from "@/components/PageHeader";
import { SegmentedControl } from "@/components/SegmentedControl";
import { EmptyState, ErrorState, Skeleton, SkeletonLines } from "@/components/States";
import { useData } from "@/components/hooks";
import { getPlayerForm, getPlayerMatchups, getPlayerVenueSplits } from "@/lib/data";
import { fmtDate, fmtDec, fmtInt, initials } from "@/lib/format";
import type {
  BattingVenueSplit,
  BowlingVenueSplit,
  MatchupRow,
  OpponentBattingSplit,
  OpponentBowlingSplit,
} from "@/lib/types";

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
  const batView = sliceRange(batPoints, effectiveRange);
  const bowlView = sliceRange(bowlPoints, effectiveRange);

  const batRuns = data.batting.reduce((sum, row) => sum + row.runs, 0);
  const batBalls = data.batting.reduce((sum, row) => sum + row.balls, 0);
  const batBaseline = batBalls > 0 ? Math.round((100 * batRuns / batBalls) * 10) / 10 : 0;
  const bowlRuns = data.bowling.reduce((sum, row) => sum + row.runs_conceded, 0);
  const bowlBalls = data.bowling.reduce((sum, row) => sum + row.legal_balls, 0);
  const bowlBaseline = bowlBalls > 0 ? Math.round((6 * bowlRuns / bowlBalls) * 100) / 100 : 0;

  // Insight: peak innings/spell and best rolling rate within the selected range.
  let bestBat: FormCurvePoint | null = null;
  let bestBatRate: FormCurvePoint | null = null;
  for (const point of batView) {
    if (!bestBat || point.value > bestBat.value) bestBat = point;
    if (
      point.rollingRate !== null &&
      (!bestBatRate || point.rollingRate > (bestBatRate.rollingRate ?? -Infinity))
    ) {
      bestBatRate = point;
    }
  }
  let bestBowl: FormCurvePoint | null = null;
  let bestBowlEcon: FormCurvePoint | null = null;
  for (const point of bowlView) {
    if (!bestBowl || point.value > bestBowl.value) bestBowl = point;
    if (
      point.rollingRate !== null &&
      (!bestBowlEcon || point.rollingRate < (bestBowlEcon.rollingRate ?? Infinity))
    ) {
      bestBowlEcon = point;
    }
  }

  const metrics: InsightMetric[] = [];
  const evidence: string[] = [];
  if (isBatting && bestBat) {
    metrics.push(
      {
        label: "Peak innings",
        value: fmtInt(bestBat.value),
        unit: bestBat.value === 1 ? "run" : "runs",
        title: `${bestBat.detail} · ${fmtDate(bestBat.date)}`,
      },
      {
        label: "Best rolling SR",
        value: bestBatRate?.rollingRate != null ? fmtDec(bestBatRate.rollingRate, 1) : "—",
      },
    );
    evidence.push(
      `Peak ${bestBat.detail} (${fmtDate(bestBat.date)})` +
        (bestBatRate?.rollingRate != null
          ? ` · best 10-innings SR ${fmtDec(bestBatRate.rollingRate, 1)} vs career ${fmtDec(
              batBaseline,
              1,
            )}`
          : ""),
    );
  }
  if (isBowling && bestBowl) {
    metrics.push(
      {
        label: "Best spell",
        value: fmtInt(bestBowl.value),
        unit: bestBowl.value === 1 ? "wicket" : "wickets",
        title: `${bestBowl.detail} · ${fmtDate(bestBowl.date)}`,
      },
      {
        label: "Best rolling econ",
        value: bestBowlEcon?.rollingRate != null ? fmtDec(bestBowlEcon.rollingRate, 2) : "—",
      },
    );
    evidence.push(
      `Best spell ${bestBowl.detail} (${fmtDate(bestBowl.date)})` +
        (bestBowlEcon?.rollingRate != null
          ? ` · best 10-spell econ ${fmtDec(bestBowlEcon.rollingRate, 2)} vs career ${fmtDec(
              bowlBaseline,
              2,
            )}`
          : ""),
    );
  }

  const both = isBatting && isBowling;

  return (
    <div className="stack-24">
      <InsightHeader
        kicker="Form insight"
        icon={<ChartLineUp size={20} weight="duotone" />}
        metrics={metrics}
        evidence={evidence.join(" · ")}
        actions={
          <>
            <span className={styles.insightNote}>
              Rolling window: 10 innings / spells · {maxLen} in this format
            </span>
            {maxLen > 20 ? (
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
            ) : null}
          </>
        }
      />

      {isBatting ? (
        <section className="stack-16" aria-label="Batting form">
          {both ? (
            <SectionHeading as="h3" title="Batting form" hint="Chronological innings with rolling averages" />
          ) : null}
          <div className={styles.chartGrid}>
            <Panel
              title="Runs per innings"
              hint="Bars = runs by result · line = 10-innings rolling average · outlined bar = best innings"
            >
              {batPoints.length === 0 ? (
                <EmptyState
                  title="No batting form yet"
                  message="No batting innings for this player in the selected format."
                />
              ) : (
                <FormBarsLineChart points={batView} mode="batting" />
              )}
            </Panel>
            <Panel
              title="Rolling strike rate"
              hint="Runs per 100 balls across the last 10 innings · teal area under the curve"
            >
              {batPoints.length === 0 ? (
                <EmptyState
                  title="No strike rate trend"
                  message="No batting innings for this player in the selected format."
                />
              ) : (
                <FormRateChart points={batView} mode="batting" baseline={batBaseline} />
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
              hint="Bars = wickets by result · line = 10-spell rolling average · outlined bar = best spell"
            >
              {bowlPoints.length === 0 ? (
                <EmptyState
                  title="No bowling form yet"
                  message="No bowling spells for this player in the selected format."
                />
              ) : (
                <FormBarsLineChart points={bowlView} mode="bowling" />
              )}
            </Panel>
            <Panel
              title="Rolling economy"
              hint="Runs per over across the last 10 spells · lower is better · teal area under the curve"
            >
              {bowlPoints.length === 0 ? (
                <EmptyState
                  title="No economy trend"
                  message="No bowling spells for this player in the selected format."
                />
              ) : (
                <FormRateChart points={bowlView} mode="bowling" baseline={bowlBaseline} />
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

type VenueStat = { label: string; value: string; primary?: boolean };

/** Focal card for the leading ground, with an initials crest and key numbers. */
function VenueFocalCard({
  kicker,
  venue,
  city,
  stats,
}: {
  kicker: string;
  venue: string;
  city: string | null;
  stats: VenueStat[];
}) {
  return (
    <div className={styles.venueFocal}>
      <div className={styles.venueFocalHead}>
        <span className={styles.venueCrest} aria-hidden>
          {initials(venue)}
        </span>
        <span className={styles.venueFocalTitle}>
          <span className={styles.venueFocalKicker}>{kicker}</span>
          <span className={styles.venueFocalName}>{venue}</span>
          {city && city.trim() !== "" ? (
            <span className={styles.venueFocalCity}>{city}</span>
          ) : null}
        </span>
      </div>
      <dl className={styles.venueFocalStats}>
        {stats.map((stat) => (
          <div
            className={`${styles.venueFocalStat} ${
              stat.primary ? styles.venueFocalPrimary : ""
            }`.trim()}
            key={stat.label}
          >
            <dt>{stat.label}</dt>
            <dd>{stat.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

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
  const batSorted = [...data.batting].sort(
    (a, b) => b.runs - a.runs || b.innings - a.innings || a.venue.localeCompare(b.venue)
  );
  const bowlSorted = [...data.bowling].sort(
    (a, b) => b.wickets - a.wickets || b.innings - a.innings || a.venue.localeCompare(b.venue)
  );
  const topBat: BattingVenueSplit | undefined = batSorted[0];
  const topBowl: BowlingVenueSplit | undefined = bowlSorted[0];
  const batBars = battingVenueBars(data.batting);
  const bowlBars = bowlingVenueBars(data.bowling);

  const metrics: InsightMetric[] = [];
  const evidence: string[] = [];
  if (isBatting && topBat) {
    metrics.push(
      {
        label: "Top ground · runs",
        value: topBat.venue,
        text: true,
        title: topBat.city ? `${topBat.venue} · ${topBat.city}` : topBat.venue,
      },
      {
        label: "Runs here",
        value: fmtInt(topBat.runs),
        unit: `${fmtInt(topBat.innings)} inn`,
      },
    );
    evidence.push(
      `${data.batting.length} venues · SR ${fmtDec(topBat.strike_rate, 1)} · HS ${fmtInt(
        topBat.high_score
      )} · Avg ${fmtDec(topBat.average, 1)} · ${fmtInt(topBat.fours)} fours, ${fmtInt(
        topBat.sixes
      )} sixes`,
    );
  }
  if (isBowling && topBowl) {
    metrics.push(
      {
        label: "Top ground · wickets",
        value: topBowl.venue,
        text: true,
        title: topBowl.city ? `${topBowl.venue} · ${topBowl.city}` : topBowl.venue,
      },
      {
        label: "Wickets here",
        value: fmtInt(topBowl.wickets),
        unit: `${fmtInt(topBowl.innings)} inn`,
      },
    );
    evidence.push(
      `${data.bowling.length} venues · Econ ${fmtDec(topBowl.economy, 2)} · ${fmtInt(
        topBowl.balls
      )} balls · Avg ${fmtDec(topBowl.average, 1)} · ${fmtInt(topBowl.dots)} dots`,
    );
  }

  return (
    <div className="stack-24">
      <InsightHeader
        kicker="Venue insight"
        icon={<MapPin size={20} weight="duotone" />}
        metrics={metrics}
        evidence={evidence.join(" · ")}
      />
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
            <Panel
              title="Top venues by runs"
              hint="Best ground up front · next seven by career runs"
            >
              {!topBat ? (
                <EmptyState
                  title="No venue splits yet"
                  message="No batting innings at a recorded venue for this format."
                />
              ) : (
                <div className="stack-16">
                  <VenueFocalCard
                    kicker="Top ground by runs"
                    venue={topBat.venue}
                    city={topBat.city}
                    stats={[
                      { label: "Runs", value: fmtInt(topBat.runs), primary: true },
                      { label: "Innings", value: fmtInt(topBat.innings) },
                      { label: "SR", value: fmtDec(topBat.strike_rate, 1) },
                      { label: "HS", value: fmtInt(topBat.high_score) },
                    ]}
                  />
                  {batBars.length > 1 ? (
                    <div className="stack-8">
                      <span className="caption-3 muted">
                        Next {batBars.length - 1} grounds by runs
                      </span>
                      <HorizontalBarsChart
                        data={batBars.slice(1)}
                        suffix="runs"
                        valueFormat={formatCount}
                      />
                    </div>
                  ) : null}
                </div>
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
            <Panel
              title="Top venues by wickets"
              hint="Best ground up front · next seven by career wickets"
            >
              {!topBowl ? (
                <EmptyState
                  title="No venue splits yet"
                  message="No bowling spells at a recorded venue for this format."
                />
              ) : (
                <div className="stack-16">
                  <VenueFocalCard
                    kicker="Top ground by wickets"
                    venue={topBowl.venue}
                    city={topBowl.city}
                    stats={[
                      { label: "Wickets", value: fmtInt(topBowl.wickets), primary: true },
                      { label: "Innings", value: fmtInt(topBowl.innings) },
                      { label: "Econ", value: fmtDec(topBowl.economy, 2) },
                      { label: "Avg", value: fmtDec(topBowl.average, 1) },
                    ]}
                  />
                  {bowlBars.length > 1 ? (
                    <div className="stack-8">
                      <span className="caption-3 muted">
                        Next {bowlBars.length - 1} grounds by wickets
                      </span>
                      <HorizontalBarsChart
                        data={bowlBars.slice(1)}
                        suffix="wkts"
                        valueFormat={formatCount}
                        stops={["#9d174d", PINK_BAR, LIME_BAR]}
                      />
                    </div>
                  ) : null}
                </div>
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

type H2HStat = { label: string; value: string; primary?: boolean };

/**
 * Top head-to-head card: identity, compact stats and a two-tone delivery
 * dominance bar. Both segments are raw counts from the same row:
 * batting = scoring balls (balls - dots) vs dot balls faced;
 * bowling = dot balls bowled vs scoring balls conceded (balls - dots).
 */
function HeadToHeadCard({
  role,
  playerName,
  row,
}: {
  role: "batting" | "bowling";
  playerName: string;
  row: MatchupRow;
}) {
  const batting = role === "batting";
  const scoring = Math.max(row.balls - row.dots, 0);
  const total = Math.max(row.balls, 1);
  // Left segment = the player's edge (scoring balls when batting, dots when bowling).
  const leftCount = batting ? scoring : row.dots;
  const rightCount = batting ? row.dots : scoring;
  const leftPct = (leftCount / total) * 100;
  const rightPct = Math.max(0, 100 - leftPct);
  const leftLabel = batting ? "Scoring balls" : "Dot balls bowled";
  const rightLabel = batting ? "Dot balls" : "Scoring balls conceded";
  const roleLabel = batting ? "Most-faced bowler" : "Most-dismissed batter";
  const stats: H2HStat[] = batting
    ? [
        { label: "Runs", value: fmtInt(row.runs), primary: true },
        { label: "Balls", value: fmtInt(row.balls) },
        { label: "Dismissals", value: fmtInt(row.wickets) },
        { label: "SR", value: fmtDec(row.strike_rate, 1) },
        { label: "Dots", value: fmtInt(row.dots) },
      ]
    : [
        { label: "Wickets", value: fmtInt(row.wickets), primary: true },
        { label: "Balls", value: fmtInt(row.balls) },
        { label: "Runs", value: fmtInt(row.runs) },
        { label: "Econ", value: fmtDec(row.economy, 2) },
        { label: "Dots", value: fmtInt(row.dots) },
      ];
  const barLabel = `${leftLabel} ${fmtInt(leftCount)} (${fmtDec(leftPct, 1)}%) vs ${rightLabel} ${fmtInt(
    rightCount
  )} (${fmtDec(rightPct, 1)}%) of ${fmtInt(row.balls)} balls`;

  return (
    <article className={styles.h2hCard} aria-label={`${playerName} vs ${row.name}`}>
      <div className={styles.h2hHead}>
        <span className={styles.h2hCrest} aria-hidden>
          {initials(row.name)}
        </span>
        <div className={styles.h2hIdentity}>
          <span className={styles.h2hKicker}>{roleLabel}</span>
          <h4 className={styles.h2hName}>{row.name}</h4>
          <span className={styles.h2hMeta}>
            {fmtInt(row.matches)} {row.matches === 1 ? "match" : "matches"} · {fmtInt(row.balls)}{" "}
            balls
          </span>
        </div>
      </div>
      <dl className={styles.h2hStats}>
        {stats.map((stat) => (
          <div
            className={`${styles.h2hStat} ${stat.primary ? styles.h2hStatPrimary : ""}`.trim()}
            key={stat.label}
          >
            <dt>{stat.label}</dt>
            <dd>{stat.value}</dd>
          </div>
        ))}
      </dl>
      <div className={styles.dominance}>
        <div className={styles.dominanceHead}>
          <span>Delivery dominance</span>
          <span className="num">{fmtInt(row.balls)} balls</span>
        </div>
        <div className={styles.dominanceBar} role="img" aria-label={barLabel}>
          <span className={styles.dominanceFillA} style={{ width: `${leftPct}%` }} />
          <span className={styles.dominanceFillB} style={{ width: `${rightPct}%` }} />
        </div>
        <div className={styles.dominanceLegend}>
          <span>
            <i className={`${styles.dominanceDot} ${styles.dominanceDotA}`} aria-hidden />
            {leftLabel} <strong>{fmtInt(leftCount)}</strong>{" "}
            <span className="num muted">{fmtDec(leftPct, 1)}%</span>
          </span>
          <span>
            <i className={`${styles.dominanceDot} ${styles.dominanceDotB}`} aria-hidden />
            {rightLabel} <strong>{fmtInt(rightCount)}</strong>{" "}
            <span className="num muted">{fmtDec(rightPct, 1)}%</span>
          </span>
        </div>
      </div>
    </article>
  );
}

/** Opponent splits live in a native details element so keyboard users can expand them. */
function CollapsibleSplit({
  title,
  hint,
  children,
}: {
  title: string;
  hint: string;
  children: ReactNode;
}) {
  return (
    <details className={styles.splitDetails}>
      <summary className={styles.splitSummary}>
        <span className={styles.splitSummaryText}>
          <span className="title-3">{title}</span>
          <span className="caption-4 faint">{hint}</span>
        </span>
        <span className={styles.splitToggle} aria-hidden>
          <CaretRight size={14} weight="bold" />
        </span>
      </summary>
      <div className={styles.splitBody}>{children}</div>
    </details>
  );
}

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
  const batTop: MatchupRow | undefined = [...data.batting].sort(
    (a, b) => b.balls - a.balls || b.runs - a.runs || a.name.localeCompare(b.name)
  )[0];
  const bowlTop: MatchupRow | undefined = [...data.bowling].sort(
    (a, b) => b.wickets - a.wickets || b.balls - a.balls || a.name.localeCompare(b.name)
  )[0];

  const batOpponents = data.batting_opponents.filter((row) => row.innings > 0);
  const batStrong = [...batOpponents].sort(
    (a, b) => b.strike_rate - a.strike_rate || b.runs - a.runs
  )[0];
  const batWeak = [...batOpponents].sort(
    (a, b) => a.strike_rate - b.strike_rate || b.runs - a.runs
  )[0];
  const bowlOpponents = data.bowling_opponents.filter((row) => row.balls > 0);
  const bowlStrong = [...bowlOpponents].sort(
    (a, b) => a.economy - b.economy || b.wickets - a.wickets
  )[0];
  const bowlWeak = [...bowlOpponents].sort(
    (a, b) => b.economy - a.economy || a.wickets - b.wickets
  )[0];

  const metrics: InsightMetric[] = [];
  const evidence: string[] = [];
  if (isBatting && batTop) {
    metrics.push(
      { label: "Most-faced bowler", value: batTop.name, text: true, title: batTop.name },
      {
        label: "Runs off him",
        value: fmtInt(batTop.runs),
        unit: `${fmtInt(batTop.balls)} balls`,
      },
    );
    let line =
      `SR ${fmtDec(batTop.strike_rate, 1)} · ${fmtInt(batTop.wickets)} ` +
      `${batTop.wickets === 1 ? "dismissal" : "dismissals"} · ${fmtInt(batTop.dots)} dots`;
    if (batStrong && batWeak && batStrong.opponent !== batWeak.opponent) {
      line +=
        ` · ${data.batting_opponents.length} opponents: best vs ${batStrong.opponent}` +
        ` (SR ${fmtDec(batStrong.strike_rate, 1)}), toughest vs ${batWeak.opponent}` +
        ` (SR ${fmtDec(batWeak.strike_rate, 1)})`;
    } else if (batStrong) {
      line += ` · ${data.batting_opponents.length} opponent${
        data.batting_opponents.length === 1 ? "" : "s"
      }, SR ${fmtDec(batStrong.strike_rate, 1)} vs ${batStrong.opponent}`;
    }
    evidence.push(line);
  }
  if (isBowling && bowlTop) {
    metrics.push(
      { label: "Most-dismissed batter", value: bowlTop.name, text: true, title: bowlTop.name },
      {
        label: "Wickets taken",
        value: fmtInt(bowlTop.wickets),
        unit: `${fmtInt(bowlTop.balls)} balls`,
      },
    );
    let line =
      `Econ ${fmtDec(bowlTop.economy, 2)} · ${fmtInt(bowlTop.runs)} runs conceded · ` +
      `${fmtInt(bowlTop.dots)} dots`;
    if (bowlStrong && bowlWeak && bowlStrong.opponent !== bowlWeak.opponent) {
      line +=
        ` · ${data.bowling_opponents.length} opponents: best vs ${bowlStrong.opponent}` +
        ` (Econ ${fmtDec(bowlStrong.economy, 2)}), toughest vs ${bowlWeak.opponent}` +
        ` (Econ ${fmtDec(bowlWeak.economy, 2)})`;
    } else if (bowlStrong) {
      line += ` · ${data.bowling_opponents.length} opponent${
        data.bowling_opponents.length === 1 ? "" : "s"
      }, Econ ${fmtDec(bowlStrong.economy, 2)} vs ${bowlStrong.opponent}`;
    }
    evidence.push(line);
  }

  return (
    <div className="stack-24">
      <InsightHeader
        kicker="Matchup insight"
        icon={<Crosshair size={20} weight="duotone" />}
        metrics={metrics}
        evidence={evidence.join(" · ")}
      />
      {isBatting ? (
        <section className="stack-16" aria-label="Batter matchups">
          {both ? (
            <SectionHeading
              as="h3"
              title="As a batter"
              hint="Head-to-head against bowlers and record by opponent"
            />
          ) : null}
          {!batTop ? (
            <Panel title="Runs vs bowlers" hint={`Top eight bowlers by runs conceded to ${playerName}`}>
              <EmptyState
                title="No head-to-head data"
                message="No ball-by-ball batting matchups for this format yet."
              />
            </Panel>
          ) : (
            <>
              <div className={styles.chartGrid}>
                <Panel
                  title="Top head-to-head"
                  hint={`${playerName} vs ${batTop.name} · most balls faced`}
                >
                  <HeadToHeadCard role="batting" playerName={playerName} row={batTop} />
                </Panel>
                <Panel
                  title="Runs vs bowlers"
                  hint={`Top eight bowlers by runs conceded to ${playerName}`}
                >
                  <HorizontalBarsChart
                    data={headToHeadBars(data.batting, "batting")}
                    suffix="runs"
                    valueFormat={formatCount}
                  />
                </Panel>
              </div>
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
              <CollapsibleSplit
                title="Batting by opponent"
                hint={`${data.format} · record against each team · ${data.batting_opponents.length} opponents · expand table`}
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
              </CollapsibleSplit>
            </>
          )}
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
          {!bowlTop ? (
            <Panel
              title="Wickets vs batters"
              hint={`Top eight batters dismissed by ${playerName}`}
            >
              <EmptyState
                title="No head-to-head data"
                message="No ball-by-ball bowling matchups for this format yet."
              />
            </Panel>
          ) : (
            <>
              <div className={styles.chartGrid}>
                <Panel
                  title="Top head-to-head"
                  hint={`${playerName} vs ${bowlTop.name} · most wickets taken`}
                >
                  <HeadToHeadCard role="bowling" playerName={playerName} row={bowlTop} />
                </Panel>
                <Panel
                  title="Wickets vs batters"
                  hint={`Top eight batters dismissed by ${playerName}`}
                >
                  <HorizontalBarsChart
                    data={headToHeadBars(data.bowling, "bowling")}
                    suffix="wkts"
                    valueFormat={formatCount}
                    stops={["#9d174d", PINK_BAR, LIME_BAR]}
                  />
                </Panel>
              </div>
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
              <CollapsibleSplit
                title="Bowling by opponent"
                hint={`${data.format} · record against each team · ${data.bowling_opponents.length} opponents · expand table`}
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
              </CollapsibleSplit>
            </>
          )}
        </section>
      ) : null}
    </div>
  );
}
