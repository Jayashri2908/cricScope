"use client";

/**
 * Player analytics charts: rolling form curves, venue splits and matchup
 * bars. Same Option C palette and tooltip conventions as charts.tsx.
 */

import { useId } from "react";
import { useReducedMotion } from "@/components/hooks";
import { useTheme } from "@/components/theme";
import styles from "@/components/pages/player/player.module.css";
import { CHART_PALETTES } from "@/lib/chart-palette";
import type { FormBattingInnings, FormBowlingSpell } from "@/lib/types";
import { CHART_REVEAL } from "@/lib/chart-motion";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  ComposedChart,
  LabelList,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const CYAN = "var(--cyan)";
const AZURE = "var(--accent)";
const LIME = "var(--lime)";
const PINK = "var(--pink)";
const AMBER = "var(--amber)";
const AXIS_LINE = "var(--chart-axis)";
const TEXT2 = "var(--text-2)";
const TEXT3 = "var(--text-3)";
const SURFACE = "var(--surface-1)";

const AXIS_TICK = { fill: TEXT2, fontSize: 12 } as const;

const FORM_WINDOW = 10;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function resultFill(result: string): string {
  const r = result.toUpperCase();
  if (r === "W") return LIME;
  if (r === "T") return CYAN;
  if (r === "L") return PINK;
  return TEXT3;
}

const RESULT_LEGEND: { label: string; fill: string }[] = [
  { label: "Win", fill: LIME },
  { label: "Loss", fill: PINK },
  { label: "Tie", fill: CYAN },
  { label: "No result", fill: TEXT3 },
];

/** Compact result-colour key shown above the form bar chart. */
function CurveLegend({ mode }: { mode: "batting" | "bowling" }) {
  return (
    <div className={styles.curveLegend} aria-label="Chart colours">
      <span className={styles.curveLegendItems}>
        {RESULT_LEGEND.map((item) => (
          <span className={styles.curveLegendItem} key={item.label}>
            <span
              className={styles.curveLegendSwatch}
              style={{ background: item.fill }}
              aria-hidden
            />
            {item.label}
          </span>
        ))}
      </span>
      <span className={styles.curveLegendNote}>
        <span className={styles.curveLegendOutline} aria-hidden />
        Best {mode === "batting" ? "innings" : "spell"}
      </span>
    </div>
  );
}

function ramp(value: number, max: number, stops: [string, string, string]): string {
  const t = max > 0 ? Math.min(Math.max(value / max, 0), 1) : 0;
  const mix = (a: string, b: string, k: number) => {
    const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
    const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
    return `#${pa
      .map((v, i) => Math.round(v + (pb[i] - v) * k).toString(16).padStart(2, "0"))
      .join("")}`;
  };
  return t < 0.5 ? mix(stops[0], stops[1], t * 2) : mix(stops[1], stops[2], (t - 0.5) * 2);
}

export function truncateLabel(text: string, max = 18): string {
  const clean = text.trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trimEnd()}…`;
}

/* ------------------------------------------------------------------ */
/* Form curves                                                         */
/* ------------------------------------------------------------------ */

export type FormCurvePoint = {
  index: string;
  date: string;
  detail: string;
  result: string;
  value: number;
  rollingAvg: number;
  rollingRate: number | null;
};

/** Batting timeline: runs per innings, rolling average and rolling SR. */
export function buildBattingForm(
  innings: FormBattingInnings[],
  window = FORM_WINDOW
): FormCurvePoint[] {
  return innings.map((row, i) => {
    const start = Math.max(0, i - window + 1);
    const slice = innings.slice(start, i + 1);
    const totalRuns = slice.reduce((sum, r) => sum + r.runs, 0);
    const totalBalls = slice.reduce((sum, r) => sum + r.balls, 0);
    return {
      index: String(i + 1),
      date: row.date,
      detail: `${row.opponent ?? "Unknown"} · ${row.runs}${row.not_out ? "*" : ""} (${row.balls}b)`,
      result: row.result,
      value: row.runs,
      rollingAvg: round2(totalRuns / slice.length),
      rollingRate: totalBalls > 0 ? round2((100 * totalRuns) / totalBalls) : null,
    };
  });
}

/** Bowling timeline: wickets per spell, rolling average and rolling economy. */
export function buildBowlingForm(
  spells: FormBowlingSpell[],
  window = FORM_WINDOW
): FormCurvePoint[] {
  return spells.map((row, i) => {
    const start = Math.max(0, i - window + 1);
    const slice = spells.slice(start, i + 1);
    const totalWickets = slice.reduce((sum, r) => sum + r.wickets, 0);
    const totalRuns = slice.reduce((sum, r) => sum + r.runs_conceded, 0);
    const totalBalls = slice.reduce((sum, r) => sum + r.legal_balls, 0);
    return {
      index: String(i + 1),
      date: row.date,
      detail: `${row.opponent ?? "Unknown"} · ${row.wickets}/${row.runs_conceded} (${row.overs} ov)`,
      result: row.result,
      value: row.wickets,
      rollingAvg: round2(totalWickets / slice.length),
      rollingRate: totalBalls > 0 ? round2((6 * totalRuns) / totalBalls) : null,
    };
  });
}

type CurveTipEntry = {
  payload?: FormCurvePoint;
};

type CurveTipProps = {
  active?: boolean;
  payload?: CurveTipEntry[];
  mode: "batting" | "bowling";
  kind: "volume" | "rate";
};

function CurveTip({ active, payload, mode, kind }: CurveTipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;
  const volUnit = mode === "batting" ? "runs" : "wkts";
  const rateLabel = mode === "batting" ? "SR" : "econ";
  const windowWord = mode === "batting" ? "innings" : "spell";
  return (
    <div className="chart-tip">
      <div className="chart-tip-label">
        {point.date} · {point.detail}
      </div>
      <div className="chart-tip-value">
        {point.value} {volUnit}
        {kind === "volume" ? ` · ${FORM_WINDOW}-${windowWord} avg ${point.rollingAvg}` : null}
      </div>
      <div className="chart-tip-sub">
        {kind === "rate"
          ? `${FORM_WINDOW}-${windowWord} ${rateLabel} ${point.rollingRate ?? "—"}`
          : `rolling ${rateLabel} ${point.rollingRate ?? "—"}`}
      </div>
    </div>
  );
}

export function FormBarsLineChart({
  points,
  mode,
}: {
  points: FormCurvePoint[];
  mode: "batting" | "bowling";
}) {
  const reduced = useReducedMotion();
  let bestIndex = -1;
  for (let i = 0; i < points.length; i += 1) {
    if (bestIndex === -1 || points[i].value > points[bestIndex].value) bestIndex = i;
  }
  return (
    <>
      <CurveLegend mode={mode} />
      <ResponsiveContainer width="100%" height={280}>
        <ComposedChart
          accessibilityLayer
          data={points}
          margin={{ top: 16, right: 8, bottom: 0, left: -20 }}
          barCategoryGap="28%"
        >
          <XAxis
            dataKey="index"
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={{ stroke: AXIS_LINE }}
            interval="preserveStartEnd"
            minTickGap={16}
            tickFormatter={(value: unknown) => (typeof value === "string" ? `#${value}` : "")}
          />
          <YAxis
            tick={{ ...AXIS_TICK, fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
          />
          <Tooltip
            content={<CurveTip mode={mode} kind="volume" />}
            cursor={{ fill: "var(--chart-cursor-fill)" }}
          />
          <Bar dataKey="value" radius={[2, 2, 0, 0]} {...CHART_REVEAL} isAnimationActive={!reduced}>
            {points.map((point, index) => (
              <Cell
                key={point.index}
                fill={resultFill(point.result)}
                stroke={index === bestIndex ? "var(--text-1)" : undefined}
                strokeWidth={index === bestIndex ? 1.5 : undefined}
              />
            ))}
          </Bar>
          <Line
            type="monotone"
            dataKey="rollingAvg"
            stroke={AMBER}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 3, fill: AMBER, stroke: SURFACE }}
            {...CHART_REVEAL}
            isAnimationActive={!reduced}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </>
  );
}

export function FormRateChart({
  points,
  mode,
  baseline,
}: {
  points: FormCurvePoint[];
  mode: "batting" | "bowling";
  baseline: number;
}) {
  const reduced = useReducedMotion();
  const gradientId = `rate-fill-${useId().replace(/[:]/g, "")}`;
  const rateLabel = mode === "batting" ? "SR" : "econ";
  return (
    <ResponsiveContainer width="100%" height={280}>
      <AreaChart accessibilityLayer data={points} margin={{ top: 20, right: 12, bottom: 0, left: -16 }}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={AZURE} stopOpacity={0.3} />
            <stop offset="100%" stopColor={AZURE} stopOpacity={0} />
          </linearGradient>
        </defs>
        <XAxis
          dataKey="index"
          tick={AXIS_TICK}
          tickLine={false}
          axisLine={{ stroke: AXIS_LINE }}
          interval="preserveStartEnd"
          minTickGap={16}
          tickFormatter={(value: unknown) => (typeof value === "string" ? `#${value}` : "")}
        />
        <YAxis
          tick={{ ...AXIS_TICK, fontSize: 12 }}
          tickLine={false}
          axisLine={false}
          domain={["auto", "auto"]}
        />
        <Tooltip
          content={<CurveTip mode={mode} kind="rate" />}
          cursor={{ stroke: "var(--chart-cursor-stroke)" }}
        />
        {baseline > 0 ? (
          <ReferenceLine
            y={baseline}
            stroke={LIME}
            strokeDasharray="4 4"
            label={{
              value: `career ${rateLabel} ${baseline}`,
              fill: LIME,
              fontSize: 12,
              position: "insideTopRight",
            }}
          />
        ) : null}
        <Area
          type="monotone"
          dataKey="rollingRate"
          stroke={AZURE}
          strokeWidth={2}
          fill={`url(#${gradientId})`}
          fillOpacity={1}
          dot={points.length <= 12 ? { r: 2, fill: AZURE, stroke: AZURE } : false}
          activeDot={{ r: 3, fill: AZURE, stroke: SURFACE }}
          connectNulls
          {...CHART_REVEAL}
          isAnimationActive={!reduced}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/* ------------------------------------------------------------------ */
/* Horizontal bars for venues and matchups                             */
/* ------------------------------------------------------------------ */

export type HorizontalBarDatum = {
  key: string;
  label: string;
  full: string;
  sublabel?: string;
  value: number;
  detail?: string;
};

type HorizontalTipProps = {
  active?: boolean;
  payload?: Array<{ payload?: HorizontalBarDatum }>;
  suffix?: string;
  valueFormat?: (value: number) => string;
};

function HorizontalTip({ active, payload, suffix, valueFormat }: HorizontalTipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;
  const value = valueFormat ? valueFormat(point.value) : String(point.value);
  const label = point.sublabel ? `${point.full} · ${point.sublabel}` : point.full;
  return (
    <div className="chart-tip">
      <div className="chart-tip-label">{label}</div>
      <div className="chart-tip-value">
        {value}
        {suffix ? ` ${suffix}` : ""}
      </div>
      {point.detail ? <div className="chart-tip-sub">{point.detail}</div> : null}
    </div>
  );
}

type CategoryTickProps = {
  x?: number | string;
  y?: number | string;
  payload?: { value?: string | number };
};

/** Single-line category label ending at the axis (no word wrapping). */
function CategoryTick({ x, y, payload }: CategoryTickProps) {
  const value = String(payload?.value ?? "");
  return (
    <text x={x} y={y} dx={-6} dy={4} textAnchor="end" fill={TEXT2} fontSize={12}>
      {value}
    </text>
  );
}

export function HorizontalBarsChart({
  data,
  suffix,
  valueFormat,
  rampKind = "runs",
  labelWidth = 136,
}: {
  data: HorizontalBarDatum[];
  suffix?: string;
  valueFormat?: (value: number) => string;
  /** Semantic ramp so light and dark themes pick their own contrast-safe stops. */
  rampKind?: "runs" | "wickets" | "phase";
  labelWidth?: number;
}) {
  const reduced = useReducedMotion();
  const { theme } = useTheme();
  const stops = CHART_PALETTES[theme][rampKind];
  const max = Math.max(...data.map((d) => d.value), 0);
  const height = Math.max(190, data.length * 36 + 24);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart
        accessibilityLayer
        data={data}
        layout="vertical"
        margin={{ top: 4, right: 56, bottom: 0, left: 4 }}
        barCategoryGap="32%"
      >
        <XAxis type="number" hide domain={[0, Math.ceil(max * 1.2) || 1]} />
        <YAxis
          type="category"
          dataKey="label"
          tick={<CategoryTick />}
          tickLine={false}
          axisLine={{ stroke: AXIS_LINE }}
          width={labelWidth}
        />
        <Tooltip
          content={<HorizontalTip suffix={suffix} valueFormat={valueFormat} />}
          cursor={{ fill: "var(--chart-cursor-fill)" }}
        />
        <Bar dataKey="value" radius={[0, 3, 3, 0]} {...CHART_REVEAL} isAnimationActive={!reduced}>
          {data.map((point) => (
            <Cell key={point.key} fill={ramp(point.value, max, stops)} />
          ))}
          <LabelList
            dataKey="value"
            position="right"
            fill={TEXT2}
            fontSize={12}
            formatter={(value: unknown) =>
              typeof value === "number" ? (valueFormat ? valueFormat(value) : String(value)) : ""
            }
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
