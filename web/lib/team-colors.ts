/**
 * Deterministic generated identity colours for team names.
 * Not official kit colours — just a stable accent per name so the same side
 * reads consistently on the scoreboard, teams header and tournament cards.
 */
export type TeamAccent = { color: string; rgb: string };

/**
 * Values point at theme tokens in globals.css so accents stay legible on both
 * the dark India Blue canvas and the warm light paper canvas.
 */
const TEAM_PALETTE: TeamAccent[] = [
  { color: "var(--team-1)", rgb: "var(--team-1-rgb)" },
  { color: "var(--team-2)", rgb: "var(--team-2-rgb)" },
  { color: "var(--team-3)", rgb: "var(--team-3-rgb)" },
  { color: "var(--team-4)", rgb: "var(--team-4-rgb)" },
  { color: "var(--team-5)", rgb: "var(--team-5-rgb)" },
];

export function teamAccent(name: string): TeamAccent {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return TEAM_PALETTE[hash % TEAM_PALETTE.length];
}
