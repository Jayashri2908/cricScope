"use client";

import type { CSSProperties } from "react";
import { ChartBar } from "@phosphor-icons/react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "@/components/States";
import { useReducedMotion } from "@/components/hooks";
import { CHART_REVEAL } from "@/lib/chart-motion";
import type { PhaseRow } from "@/lib/types";
import { str } from "./helpers";
import styles from "./tournament.module.css";

export type RankItem = {
  label: string;
  display: string;
  value: number;
};

/** DOM bar list on the shared .rank-row grid, animated via --pct scale. */
export function RankList({
  items,
  fill,
  emptyTitle,
  emptyMessage,
}: {
  items: RankItem[];
  fill: string;
  emptyTitle: string;
  emptyMessage: string;
}) {
  if (items.length === 0) {
    return (
      <EmptyState title={emptyTitle} message={emptyMessage} icon={<ChartBar size={28} />} />
    );
  }
  const max = Math.max(...items.map((item) => item.value), 1);
  return (
    <div className={styles.rankArea}>
      {items.map((item, index) => (
        <div className="rank-row" key={`${item.label}-${index}`}>
          <span className="caption-3 faint num">{index + 1}</span>
          <span className="caption-2 num rank-value">{item.display}</span>
          <span className="caption-2 clip-text" title={item.label}>
            {item.label}
          </span>
          <div className="rank-bar-track">
            <div
              className="rank-bar-fill is-in"
              style={
                {
                  backgroundColor: fill,
                  "--pct": String(Math.max(item.value / max, 0.02)),
                } as CSSProperties
              }
            />
          </div>
        </div>
      ))}
    </div>
  );
}

type TipPayloadEntry = {
  name?: unknown;
  value?: unknown;
  color?: unknown;
};

/** Shared recharts tooltip wired to the .chart-tip design system styles. */
export function ChartTip({
  active,
  label,
  payload,
}: {
  active?: boolean;
  label?: string | number;
  payload?: readonly TipPayloadEntry[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="chart-tip">
      {label !== undefined && label !== "" ? (
        <div className="chart-tip-label">{String(label)}</div>
      ) : null}
      {payload.map((entry, index) => {
        const value = typeof entry.value === "number" ? entry.value : Number(entry.value);
        return (
          <div className="row-8" key={index}>
            <span
              aria-hidden="true"
              className={styles.tipDot}
              style={{ background: str(entry.color) }}
            />
            <span className="caption-3 muted">{str(entry.name)}</span>
            <span className="chart-tip-value">
              {Number.isFinite(value) ? String(Math.round(value * 100) / 100) : "—"}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Runs per over as bars with boundary and dot rates as lines on a percent axis. */
export function PhaseChart({ phases }: { phases: PhaseRow[] }) {
  const reduced = useReducedMotion();
  if (phases.length === 0) {
    return (
      <EmptyState
        title="No phase data"
        message="Scoring by phase has not been computed for this tournament."
        icon={<ChartBar size={28} />}
      />
    );
  }
  return (
    <div className={styles.chartBox}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart
          accessibilityLayer
          data={phases}
          margin={{ top: 12, right: 12, bottom: 4, left: 0 }}
        >
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis
            dataKey="phase"
            tick={{ fill: "var(--text-2)", fontSize: 12 }}
            axisLine={{ stroke: "var(--line)" }}
            tickLine={false}
          />
          <YAxis
            yAxisId="rate"
            width={44}
            tick={{ fill: "var(--text-2)", fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(value: number) => String(value)}
          />
          <YAxis
            yAxisId="pct"
            orientation="right"
            domain={[0, 100]}
            width={48}
            tick={{ fill: "var(--text-2)", fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(value: number) => `${value}%`}
          />
          <Tooltip content={<ChartTip />} cursor={{ fill: "var(--cyan-dim)" }} />
          <Legend
            wrapperStyle={{ color: "var(--text-2)", fontSize: 12 }}
            iconType="circle"
            iconSize={8}
          />
          <Bar
            yAxisId="rate"
            dataKey="run_rate"
            name="Runs per over"
            fill="var(--cyan)"
            radius={[4, 4, 0, 0]}
            maxBarSize={48}
            {...CHART_REVEAL}
            isAnimationActive={!reduced}
          />
          <Line
            yAxisId="pct"
            dataKey="boundary_pct"
            name="Boundary %"
            stroke="var(--lime)"
            strokeWidth={2}
            dot={{ r: 3, fill: "var(--lime)" }}
            activeDot={{ r: 4 }}
            {...CHART_REVEAL}
            isAnimationActive={!reduced}
          />
          <Line
            yAxisId="pct"
            dataKey="dot_pct"
            name="Dot %"
            stroke="var(--pink)"
            strokeWidth={2}
            dot={{ r: 3, fill: "var(--pink)" }}
            activeDot={{ r: 4 }}
            {...CHART_REVEAL}
            isAnimationActive={!reduced}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
