"use client";

/**
 * Group-indexed radar for the compare page: each metric is scaled to the
 * selected group (100 = group best) and economy is inverted because lower is
 * better.
 */

import { useReducedMotion } from "@/components/hooks";
import {
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import type { PlayerSplit } from "@/lib/types";
import { toFloat } from "@/lib/data";
import { CHART_REVEAL } from "@/lib/chart-motion";
import styles from "./compare.module.css";

const SERIES_COLORS = ["var(--cyan)", "var(--lime)", "var(--pink)"];
const GRID = "var(--chart-grid)";
const TEXT2 = "var(--text-2)";
const TEXT3 = "var(--text-3)";

export const COMPARE_CATEGORIES = [
  "Runs",
  "Average",
  "Strike rate",
  "Wickets",
  "Economy",
  "Matches",
] as const;

export type IndexedSeries = {
  id: string;
  name: string;
  values: Record<string, number>;
};

/** Index the selected cohort on each metric; higher is better. */
export function indexedSeries(profiles: PlayerSplit[]): IndexedSeries[] {
  const maxOf = (pick: (p: PlayerSplit) => number) =>
    profiles.map(pick).reduce((a, b) => Math.max(a, b), 0) || 1;
  const maxes = {
    Runs: maxOf((p) => toFloat(p.runs)),
    Average: maxOf((p) => toFloat(p.average)),
    "Strike rate": maxOf((p) => toFloat(p.strike_rate)),
    Wickets: maxOf((p) => toFloat(p.wickets)),
    Matches: maxOf((p) => toFloat(p.matches)),
  };
  const economies = profiles
    .filter((p) => toFloat(p.wickets) > 0 && toFloat(p.economy) > 0)
    .map((p) => toFloat(p.economy));
  const high = economies.reduce((a, b) => Math.max(a, b), 0);
  const low = economies.length > 0 ? economies.reduce((a, b) => Math.min(a, b), high) : 0;

  return profiles.map((profile) => {
    const values: Record<string, number> = {
      Runs: (100 * toFloat(profile.runs)) / maxes.Runs,
      Average: (100 * toFloat(profile.average)) / maxes.Average,
      "Strike rate": (100 * toFloat(profile.strike_rate)) / maxes["Strike rate"],
      Wickets: (100 * toFloat(profile.wickets)) / maxes.Wickets,
      Matches: (100 * toFloat(profile.matches)) / maxes.Matches,
    };
    const bowls = toFloat(profile.wickets) > 0 && toFloat(profile.economy) > 0;
    if (bowls && high > low) {
      values.Economy = (100 * (high - toFloat(profile.economy))) / (high - low);
    } else if (bowls) {
      values.Economy = 100;
    } else {
      values.Economy = 0;
    }
    return { id: profile.id, name: profile.name, values };
  });
}

type TipEntry = { name?: string | number; value?: string | number | Array<string | number>; color?: string };

function RadarTip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TipEntry[];
  label?: string | number;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="chart-tip">
      <div className="chart-tip-label">{label}</div>
      {payload.map((entry) => {
        const value = Array.isArray(entry.value) ? entry.value[0] : entry.value;
        const numeric = typeof value === "number" ? value : Number(value);
        return (
          <div key={String(entry.name)} className="row-8" style={{ gap: 6 }}>
            <span
              aria-hidden
              style={{ width: 8, height: 8, borderRadius: 999, background: entry.color, flexShrink: 0 }}
            />
            <span className="caption-4" style={{ color: "var(--text-2)" }}>
              {String(entry.name)}
            </span>
            <span className="chart-tip-value">{Number.isFinite(numeric) ? Math.round(numeric) : "—"}</span>
          </div>
        );
      })}
    </div>
  );
}

export function CompareRadar({ series, fill = false }: { series: IndexedSeries[]; fill?: boolean }) {
  const reduced = useReducedMotion();
  const data = COMPARE_CATEGORIES.map((category) => {
    const row: Record<string, string | number> = { category };
    for (const item of series) {
      row[item.name] = Math.round(item.values[category] ?? 0);
    }
    return row;
  });

  return (
    <div className={fill ? styles.radarFill : undefined}>
      <ResponsiveContainer width="100%" height={fill ? "100%" : 360}>
        <RadarChart
          accessibilityLayer
          data={data}
          outerRadius="70%"
          margin={{ top: 8, right: 32, bottom: 0, left: 32 }}
        >
          <PolarGrid stroke={GRID} />
          <PolarAngleAxis dataKey="category" tick={{ fill: TEXT2, fontSize: 12 }} />
          <PolarRadiusAxis
            domain={[0, 100]}
            tick={{ fill: TEXT3, fontSize: 12 }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip content={<RadarTip />} />
          {series.map((item, i) => (
            <Radar
              key={item.id}
              name={item.name}
              dataKey={item.name}
              stroke={SERIES_COLORS[i % SERIES_COLORS.length]}
              strokeWidth={2}
              fill={SERIES_COLORS[i % SERIES_COLORS.length]}
              fillOpacity={0.12}
              {...CHART_REVEAL}
              isAnimationActive={!reduced}
            />
          ))}
          <Legend
            wrapperStyle={{ fontSize: 12, color: TEXT2 }}
            iconType="plainline"
            iconSize={12}
          />
        </RadarChart>
      </ResponsiveContainer>

      {/* Accessible fallback for the indexed values. */}
      <div className="sr-only">
        <table>
          <caption>Indexed career metrics, 0 to 100, where 100 is the group best</caption>
          <thead>
            <tr>
              <th scope="col">Player</th>
              {COMPARE_CATEGORIES.map((category) => (
                <th key={category} scope="col">
                  {category}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {series.map((item) => (
              <tr key={item.id}>
                <th scope="row">{item.name}</th>
                {COMPARE_CATEGORIES.map((category) => (
                  <td key={category}>{Math.round(item.values[category] ?? 0)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
