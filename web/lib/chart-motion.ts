/**
 * Shared Recharts reveal timing: a short 180ms ease-out so charts settle
 * without delaying reading. Pair with `isAnimationActive={!reduced}` so
 * `prefers-reduced-motion` skips chart animation entirely.
 */
export const CHART_REVEAL = {
  animationDuration: 180,
  animationEasing: "ease-out" as const,
};
