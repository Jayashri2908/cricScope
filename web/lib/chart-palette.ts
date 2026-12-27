import type { Theme } from "./theme";

/** Low → mid → high stops for interpolated bar ramps (hex, because ramp() mixes channels). */
export type ChartRamp = [string, string, string];

export type ChartPalette = {
  /** Runs / volume ramps (blue family). */
  runs: ChartRamp;
  /** Wickets / bowling volume ramps (pink family). */
  wickets: ChartRamp;
  /** Phase-rate ramps (pink low → blue high). */
  phase: ChartRamp;
};

/**
 * Ramps are the only chart colours that must be resolved in JS (they are
 * interpolated per value). Everything else reads CSS custom properties so it
 * follows the active theme automatically.
 */
export const CHART_PALETTES: Record<Theme, ChartPalette> = {
  dark: {
    runs: ["#1f6bff", "#5fd4ff", "#e0f2fe"],
    wickets: ["#9d174d", "#f472b6", "#facc15"],
    phase: ["#f472b6", "#5fd4ff", "#e0f2fe"],
  },
  light: {
    runs: ["#93c5fd", "#3b82f6", "#1d4ed8"],
    wickets: ["#f9a8d4", "#db2777", "#831843"],
    phase: ["#f9a8d4", "#60a5fa", "#1e40af"],
  },
};
