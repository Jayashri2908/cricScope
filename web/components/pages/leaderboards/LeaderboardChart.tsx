"use client";

/**
 * Horizontal top 10 bar chart for the leaderboards page — cyan to lime
 * ramp with value labels, mirroring charts.py leaderboard_bar.
 */

import { useReducedMotion } from "@/components/hooks";
import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { LeaderboardRow } from "@/lib/types";

const CYAN = "#22d3ee";
const LIME = "#a3e635";
const DEEP = "#155e75";
const AXIS_LINE = "#313131";
const TEXT2 = "#a6a6a6";
const TEXT3 = "#737373";

function lerpHex(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const mix = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `#${mix.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

function ramp(value: number, max: number): string {
  const t = max > 0 ? Math.min(Math.max(value / max, 0), 1) : 0;
  return t < 0.55 ? lerpHex(DEEP, CYAN, t / 0.55) : lerpHex(CYAN, LIME, (t - 0.55) / 0.45);
}

type TipEntry = { value?: string | number | Array<string | number> };

function ChartTip({
  active,
  payload,
  label,
  suffix,
}: {
  active?: boolean;
  payload?: TipEntry[];
  label?: string | number;
  suffix?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const value = Array.isArray(payload[0].value) ? payload[0].value[0] : payload[0].value;
  return (
    <div className="chart-tip">
      <div className="chart-tip-label">{label}</div>
      <div className="chart-tip-value">
        {value}
        {suffix ? ` ${suffix}` : ""}
      </div>
    </div>
  );
}

export function LeaderboardChart({
  rows,
  label,
  format,
}: {
  rows: LeaderboardRow[];
  label: string;
  format: (value: number) => string;
}) {
  const reduced = useReducedMotion();
  const ordered = [...rows].reverse();
  const data = ordered.map((row) => ({ name: row.name, value: row.value }));
  const max = Math.max(...data.map((d) => d.value), 0);
  return (
    <ResponsiveContainer width="100%" height={Math.max(300, 34 * rows.length + 40)}>
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 8, right: 64, bottom: 0, left: 8 }}
        barCategoryGap="32%"
      >
        <XAxis type="number" hide domain={[0, Math.ceil(max * 1.28) || 10]} />
        <YAxis
          type="category"
          dataKey="name"
          width={148}
          tick={{ fill: TEXT2, fontSize: 11 }}
          tickLine={false}
          axisLine={{ stroke: AXIS_LINE }}
          tickFormatter={(value: string) =>
            value.length > 19 ? `${value.slice(0, 18)}…` : value
          }
        />
        <Tooltip content={<ChartTip suffix={label.toLowerCase()} />} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
        <Bar dataKey="value" radius={[0, 3, 3, 0]} isAnimationActive={!reduced}>
          {data.map((entry) => (
            <Cell key={entry.name} fill={ramp(entry.value, max)} />
          ))}
          <LabelList
            dataKey="value"
            position="right"
            fill={TEXT3}
            fontSize={11}
            formatter={(value: unknown) => (typeof value === "number" ? format(value) : "")}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
