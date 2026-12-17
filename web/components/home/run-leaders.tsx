"use client";

import Link from "next/link";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, LabelList } from "recharts";
import { getLeaderboard } from "@/lib/data";
import type { LeaderboardRow } from "@/lib/types";
import { fmtInt } from "@/lib/format";
import { Panel } from "../Panel";
import { SectionHeading } from "../PageHeader";
import { ErrorState, Skeleton } from "../States";
import { useReducedMotion, useData } from "../hooks";

const CHART_HEIGHT = 300;

function ChartTip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: { name: string; value: number } }>;
}) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="chart-tip">
      <div className="chart-tip-label">{row.name}</div>
      <div className="chart-tip-value">{fmtInt(row.value)} runs</div>
    </div>
  );
}

function truncateTick(value: string): string {
  return value.length > 18 ? `${value.slice(0, 17)}…` : value;
}

/** Run leaders — top 8 by career runs, horizontal bars, leader on top. */
export function RunLeaders() {
  const reduced = useReducedMotion();
  const { data, loading, error, reload } = useData(() => getLeaderboard("Runs", 8), []);

  // Recharts renders the first category at the bottom of a vertical layout,
  // so reverse to put the runs leader on top.
  const rows = data ? [...data].reverse() : [];
  const leader = data?.[0];

  return (
    <section className="section" aria-labelledby="leaders-title">
      <div id="leaders-title">
        <SectionHeading
          title="Run leaders"
          hint="Career runs across every covered competition"
          as="h2"
        />
      </div>
      <Panel
        title="All T20s · Cricsheet database"
        hint="Top eight run scorers, career totals"
        actions={
          <Link href="/leaderboards" className="quick-link">
            Open leaderboards
          </Link>
        }
      >
        {loading ? (
          <Skeleton style={{ height: CHART_HEIGHT, width: "100%" }} aria-hidden="true" />
        ) : error ? (
          <ErrorState title="The run leaders could not load" message={error} onRetry={reload} />
        ) : rows.length === 0 || !leader ? (
          <ErrorState
            title="No leaderboard data"
            message="The database returned no rows for this metric. Reload to try again."
            onRetry={reload}
          />
        ) : (
          <>
            <div
              role="img"
              aria-label={`Top eight run scorers across all T20s, led by ${leader.name} with ${fmtInt(
                leader.value,
              )} runs.`}
            >
              <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
                <BarChart
                  data={rows}
                  layout="vertical"
                  margin={{ top: 4, right: 56, bottom: 4, left: 0 }}
                >
                  <XAxis type="number" hide domain={[0, "dataMax"]} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={132}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: "var(--text-2)", fontSize: 12 }}
                    tickFormatter={truncateTick}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(255, 255, 255, 0.04)" }}
                    content={<ChartTip />}
                  />
                  <Bar
                    dataKey="value"
                    fill="#22d3ee"
                    radius={[0, 4, 4, 0]}
                    barSize={16}
                    isAnimationActive={!reduced}
                  >
                    <LabelList
                      dataKey="value"
                      position="right"
                      formatter={(value: unknown) => fmtInt(Number(value))}
                      style={{ fill: "var(--text-3)", fontSize: 11, fontFamily: "var(--font-mono)" }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <ol className="sr-only">
              {(data ?? []).map((row: LeaderboardRow, index: number) => (
                <li key={row.id}>
                  {index + 1}. {row.name} — {fmtInt(row.value)} runs
                </li>
              ))}
            </ol>
          </>
        )}
      </Panel>
    </section>
  );
}
