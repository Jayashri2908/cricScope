"use client";

/**
 * Page-local recharts kit for the player profile (Option C dark palette,
 * value labels, gold average line, gold/pink result coloring).
 */

import { useReducedMotion } from "@/components/hooks";
import { useTheme } from "@/components/theme";
import { CHART_PALETTES } from "@/lib/chart-palette";
import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { PhaseRates, RecentBatting, RecentBowling, SeasonValue } from "@/lib/types";
import { CHART_REVEAL } from "@/lib/chart-motion";

const CYAN = "var(--cyan)";
const LIME = "var(--lime)";
const PINK = "var(--pink)";
const AMBER = "var(--amber)";
const ROSE = "var(--rose)";
const SLATE = "var(--chart-slate)";
const GRID = "var(--chart-grid)";
const AXIS_LINE = "var(--chart-axis)";
const TEXT2 = "var(--text-2)";
const TEXT3 = "var(--text-3)";

const DONUT_COLORS = [CYAN, LIME, PINK, AMBER, ROSE, SLATE];

function lerpHex(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const mix = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `#${mix.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** Three stop colorscale (low → mid → high stops). */
function ramp(value: number, max: number, stops: [string, string, string]): string {
  const t = max > 0 ? Math.min(Math.max(value / max, 0), 1) : 0;
  return t < 0.5 ? lerpHex(stops[0], stops[1], t * 2) : lerpHex(stops[1], stops[2], (t - 0.5) * 2);
}

/** Short team label for chart axes using common cricketing abbreviations. */
const TEAM_SHORT: Record<string, string> = {
  // Internationals
  Afghanistan: "AFG", Australia: "AUS", Bangladesh: "BAN", Canada: "CAN",
  England: "ENG", India: "IND", Ireland: "IRE", Kenya: "KEN", Namibia: "NAM",
  Nepal: "NEP", Netherlands: "NED", "New Zealand": "NZ", Oman: "OMA",
  Pakistan: "PAK", Scotland: "SCO", "South Africa": "SA", "Sri Lanka": "SL",
  Uganda: "UGA", "United States": "USA", "United States of America": "USA",
  "United Arab Emirates": "UAE", "Papua New Guinea": "PNG", "Hong Kong": "HK",
  "West Indies": "WI", Zimbabwe: "ZIM",
  // IPL
  "Chennai Super Kings": "CSK", "Deccan Chargers": "DCH", "Delhi Capitals": "DC",
  "Gujarat Lions": "GL", "Gujarat Titans": "GT", "Kochi Tuskers Kerala": "KTK",
  "Kolkata Knight Riders": "KKR", "Lucknow Super Giants": "LSG",
  "Mumbai Indians": "MI", "Punjab Kings": "PBKS", "Pune Warriors": "PWI",
  "Rajasthan Royals": "RR", "Rising Pune Supergiant": "RPS",
  "Royal Challengers Bengaluru": "RCB", "Sunrisers Hyderabad": "SRH",
  // Other T20 leagues (BBL, CPL, SA20, ILT20)
  "Abu Dhabi Knight Riders": "ADKR", "Adelaide Strikers": "STR",
  "Antigua Hawksbills": "AH", "Antigua and Barbuda Falcons": "ABF",
  "Barbados Royals": "BR", "Barbados Tridents": "BT", "Brisbane Heat": "HEA",
  "Desert Vipers": "DV", "Dubai Capitals": "DBC", "Durban's Super Giants": "DSG",
  "Gulf Giants": "GG", "Guyana Amazon Warriors": "GAW", "Hobart Hurricanes": "HUR",
  "Jamaica Kingsmen": "JK", "Jamaica Tallawahs": "JT", "Joburg Super Kings": "JSK",
  "MI Cape Town": "MICT", "MI Emirates": "MIE", "Melbourne Renegades": "REN",
  "Melbourne Stars": "STA", "Paarl Royals": "PR", "Perth Scorchers": "SCO",
  "Pretoria Capitals": "PC", "Sharjah Warriors": "SW", "Sharjah Warriorz": "SW",
  "St Kitts and Nevis Patriots": "SKN", "St Lucia Kings": "SLK",
  "St Lucia Stars": "SLS", "St Lucia Zouks": "SLZ",
  "Sunrisers Eastern Cape": "SEC", "Sydney Sixers": "SIX", "Sydney Thunder": "THU",
  "Trinbago Knight Riders": "TKR", "Trinidad & Tobago Red Steel": "TTRS",
};

export function shortTeam(name: string | null | undefined): string {
  const text = (name ?? "").trim();
  if (!text) return "—";
  return TEAM_SHORT[text] ?? text.slice(0, 3).toUpperCase();
}

type TipEntry = {
  name?: string | number;
  value?: string | number | Array<string | number>;
  color?: string;
  payload?: { label?: string | number; fill?: string };
};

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
  const first = payload[0];
  const value = Array.isArray(first.value) ? first.value[0] : first.value;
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

const AXIS_TICK = { fill: TEXT2, fontSize: 11 } as const;

/* ------------------------------------------------------------------ */
/* Season bars — runs (navy→sky→ice ramp) or wickets (pink→gold ramp)  */
/* ------------------------------------------------------------------ */

function SeasonBars({
  data,
  dataKey,
  rampStops,
  suffix,
  averageLine,
  reduced,
  fill = false,
}: {
  data: SeasonValue[];
  dataKey: "runs" | "wickets";
  rampStops: [string, string, string];
  suffix?: string;
  averageLine?: boolean;
  reduced: boolean;
  /** Stretch to the parent's height instead of a fixed 300px. */
  fill?: boolean;
}) {
  const values = data.map((d) => d[dataKey] ?? 0);
  const max = Math.max(...values, 0);
  const avg = values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : 0;
  const showLabels = data.length <= 14;
  return (
    <ResponsiveContainer width="100%" height={fill ? "100%" : 300}>
      <BarChart accessibilityLayer data={data} margin={{ top: 24, right: 8, bottom: 0, left: -16 }} barGap={0}>
        <XAxis
          dataKey="season"
          tick={AXIS_TICK}
          tickLine={false}
          axisLine={{ stroke: AXIS_LINE }}
          interval={data.length > 18 ? 2 : 0}
        />
        <YAxis tick={{ ...AXIS_TICK, fontSize: 10 }} tickLine={false} axisLine={false} />
        <Tooltip
          content={<ChartTip suffix={suffix} />}
          cursor={{ fill: "var(--chart-cursor-fill)" }}
        />
        <Bar dataKey={dataKey} radius={[3, 3, 0, 0]} {...CHART_REVEAL} isAnimationActive={!reduced}>
          {data.map((entry, i) => (
            <Cell key={entry.season} fill={ramp(entry[dataKey] ?? 0, max, rampStops)} />
          ))}
          {showLabels ? (
            <LabelList
              dataKey={dataKey}
              position="top"
              fill={TEXT3}
              fontSize={10}
              formatter={(value: unknown) => (typeof value === "number" ? String(value) : "")}
            />
          ) : null}
        </Bar>
        {averageLine && values.length > 1 ? (
          <ReferenceLine
            y={avg}
            stroke={LIME}
            strokeDasharray="4 4"
            label={{
              value: `avg ${Math.round(avg).toLocaleString("en-US")}`,
              fill: LIME,
              fontSize: 10,
              position: "insideTopRight",
            }}
          />
        ) : null}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function RunsBySeasonChart({ data, fill }: { data: SeasonValue[]; fill?: boolean }) {
  const reduced = useReducedMotion();
  const { theme } = useTheme();
  return <SeasonBars data={data} dataKey="runs" rampStops={CHART_PALETTES[theme].runs} averageLine reduced={reduced} fill={fill} />;
}

export function WicketsBySeasonChart({ data, fill }: { data: SeasonValue[]; fill?: boolean }) {
  const reduced = useReducedMotion();
  const { theme } = useTheme();
  return <SeasonBars data={data} dataKey="wickets" rampStops={CHART_PALETTES[theme].wickets} reduced={reduced} fill={fill} />;
}

/* ------------------------------------------------------------------ */
/* Phase bars — horizontal, value labels outside                       */
/* ------------------------------------------------------------------ */

export function PhaseBarsChart({
  values,
  label,
}: {
  values: PhaseRates;
  label: "Strike rate" | "Economy";
}) {
  const reduced = useReducedMotion();
  const { theme } = useTheme();
  const data = [
    { phase: "Powerplay", value: values.Powerplay },
    { phase: "Middle", value: values.Middle },
    { phase: "Death", value: values.Death },
  ];
  const max = Math.max(...data.map((d) => d.value), 0);
  return (
    <ResponsiveContainer width="100%" height={230}>
      <BarChart
        accessibilityLayer
        data={data}
        layout="vertical"
        margin={{ top: 8, right: 56, bottom: 0, left: -8 }}
        barCategoryGap="38%"
      >
        <XAxis type="number" hide domain={[0, Math.ceil(max * 1.25) || 10]} />
        <YAxis
          type="category"
          dataKey="phase"
          tick={AXIS_TICK}
          tickLine={false}
          axisLine={{ stroke: AXIS_LINE }}
          width={86}
        />
        <Tooltip
          content={<ChartTip suffix={label === "Economy" ? "runs per over" : "runs per 100 balls"} />}
          cursor={{ fill: "var(--chart-cursor-fill)" }}
        />
        <Bar dataKey="value" radius={[0, 3, 3, 0]} {...CHART_REVEAL} isAnimationActive={!reduced}>
          {data.map((entry) => (
            <Cell key={entry.phase} fill={ramp(entry.value, max, CHART_PALETTES[theme].phase)} />
          ))}
          <LabelList
            dataKey="value"
            position="right"
            fill={TEXT2}
            fontSize={11}
            formatter={(value: unknown) => (typeof value === "number" ? value.toFixed(2) : "")}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/* ------------------------------------------------------------------ */
/* Phase radar — value vs benchmark (gold dotted)                      */
/* ------------------------------------------------------------------ */

export type PhaseBenchmark = { Powerplay: number; Middle: number; Death: number };

export function PhaseRadarChart({
  values,
  label,
  benchmark,
}: {
  values: PhaseRates;
  label: "Strike rate" | "Economy";
  benchmark: PhaseBenchmark;
}) {
  const reduced = useReducedMotion();
  const data = [
    { phase: "Powerplay", value: values.Powerplay, bench: benchmark.Powerplay },
    { phase: "Middle", value: values.Middle, bench: benchmark.Middle },
    { phase: "Death", value: values.Death, bench: benchmark.Death },
  ];
  return (
    <ResponsiveContainer width="100%" height={320}>
      <RadarChart
        accessibilityLayer
        data={data}
        outerRadius="72%"
        margin={{ top: 12, right: 24, bottom: 0, left: 24 }}
      >
        <PolarGrid stroke={GRID} />
        <PolarAngleAxis dataKey="phase" tick={{ fill: TEXT2, fontSize: 12 }} />
        <PolarRadiusAxis tick={{ fill: TEXT3, fontSize: 10 }} tickLine={false} axisLine={false} />
        <Tooltip content={<ChartTip />} />
        <Radar
          name={label}
          dataKey="value"
          stroke={CYAN}
          strokeWidth={2}
          fill={CYAN}
          fillOpacity={0.16}
          {...CHART_REVEAL}
          isAnimationActive={!reduced}
        />
        <Radar
          name="Benchmark"
          dataKey="bench"
          stroke={LIME}
          strokeWidth={1.4}
          strokeDasharray="4 4"
          fill="transparent"
          {...CHART_REVEAL}
          isAnimationActive={!reduced}
        />
      </RadarChart>
    </ResponsiveContainer>
  );
}

/* ------------------------------------------------------------------ */
/* Dismissal / wicket type donut with center total + legend rows       */
/* ------------------------------------------------------------------ */

export type DonutSlice = { name: string; value: number; fill: string };

export function toDonutSlices(source: Record<string, number>): DonutSlice[] {
  return Object.entries(source).map(([name, value], i) => ({
    name,
    value,
    fill: DONUT_COLORS[i % DONUT_COLORS.length],
  }));
}

export function DonutChart({ slices }: { slices: DonutSlice[] }) {
  const reduced = useReducedMotion();
  const total = slices.reduce((a, s) => a + s.value, 0);
  return (
    <div style={{ position: "relative" }}>
      <ResponsiveContainer width="100%" height={252}>
        <PieChart accessibilityLayer>
          <Tooltip content={<ChartTip />} />
          <Pie
            data={slices}
            dataKey="value"
            nameKey="name"
            innerRadius="62%"
            outerRadius="88%"
            stroke="var(--surface-1)"
            strokeWidth={2}
            {...CHART_REVEAL}
            isAnimationActive={!reduced}
          >
            {slices.map((slice) => (
              <Cell key={slice.name} fill={slice.fill} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div
        aria-hidden
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          pointerEvents: "none",
        }}
      >
        <span className="num" style={{ fontSize: 22, lineHeight: "26px", fontWeight: 600, color: CYAN }}>
          {total.toLocaleString("en-US")}
        </span>
        <span className="caption-4 faint">total</span>
      </div>
    </div>
  );
}

/** Legend rows with counts and share of total. */
export function DonutLegend({ slices }: { slices: DonutSlice[] }) {
  const total = slices.reduce((a, s) => a + s.value, 0) || 1;
  return (
    <ul className="row-wrap" style={{ justifyContent: "center", gap: "8px 16px", marginTop: 4 }}>
      {slices.map((slice) => (
        <li key={slice.name} className="row-8" style={{ gap: 6 }}>
          <span aria-hidden style={{ width: 8, height: 8, borderRadius: 999, background: slice.fill, flexShrink: 0 }} />
          <span className="caption-3" style={{ color: "var(--text-1)" }}>{slice.name}</span>
          <span className="caption-4 faint num">
            {slice.value} · {Math.round((100 * slice.value) / total)}%
          </span>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Recent form — last 5, gold win / pink loss / sky tie / gray NR     */
/* ------------------------------------------------------------------ */

export type FormRow = {
  opponent: string | null;
  value: number;
  result: string;
  detail: string;
};

function resultFill(result: string): string {
  const r = result.toUpperCase();
  if (r === "W") return LIME;
  if (r === "T") return CYAN;
  if (r === "L") return PINK;
  return SLATE;
}

export function RecentFormChart({
  rows,
  mode,
}: {
  rows: FormRow[];
  mode: "batting" | "bowling";
}) {
  const anim = useReducedMotion();
  const data = rows.map((row) => ({
    opp: shortTeam(row.opponent),
    value: row.value,
    fill: resultFill(row.result),
    detail: row.detail,
  }));
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart
        accessibilityLayer
        data={data}
        margin={{ top: 24, right: 8, bottom: 0, left: -24 }}
        barCategoryGap="38%"
      >
        <XAxis dataKey="opp" tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: AXIS_LINE }} interval={0} />
        <YAxis tick={{ ...AXIS_TICK, fontSize: 10 }} tickLine={false} axisLine={false} />
        <Tooltip
          content={<RecentTip suffix={mode === "batting" ? "runs" : "wkts"} />}
          cursor={{ fill: "var(--chart-cursor-fill)" }}
        />
        <Bar dataKey="value" radius={[3, 3, 0, 0]} {...CHART_REVEAL} isAnimationActive={!anim}>
          {data.map((entry, i) => (
            <Cell key={`${entry.opp}-${i}`} fill={entry.fill} />
          ))}
          <LabelList
            dataKey="value"
            position="top"
            fill="var(--text-1)"
            fontSize={11}
            formatter={(value: unknown) => (typeof value === "number" ? String(value) : "")}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

function RecentTip({
  active,
  payload,
  suffix,
}: {
  active?: boolean;
  payload?: Array<TipEntry & { payload?: { detail?: string } }>;
  suffix?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const first = payload[0];
  const value = Array.isArray(first.value) ? first.value[0] : first.value;
  return (
    <div className="chart-tip">
      <div className="chart-tip-label">{first.payload?.detail}</div>
      <div className="chart-tip-value">
        {value} {suffix}
      </div>
    </div>
  );
}

export function battingFormRows(rows: RecentBatting[]): FormRow[] {
  return rows.map((row) => ({
    opponent: row.opponent,
    value: row.runs,
    result: row.result,
    detail: `${row.opponent ?? "Unknown"} · ${row.balls} balls · SR ${row.sr.toFixed(1)}`,
  }));
}

export function bowlingFormRows(rows: RecentBowling[]): FormRow[] {
  return rows.map((row) => ({
    opponent: row.opponent,
    value: row.wickets,
    result: row.result,
    detail: `${row.opponent ?? "Unknown"} · ${row.overs ?? 0} ov · ${row.economy.toFixed(2)} econ`,
  }));
}
