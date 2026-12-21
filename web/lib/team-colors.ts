/**
 * Deterministic generated identity colours for team names.
 * Not official kit colours — just a stable accent per name so the same side
 * reads consistently on the scoreboard, teams header and tournament cards.
 */
export type TeamAccent = { color: string; rgb: string };

const TEAM_PALETTE: TeamAccent[] = [
  { color: "#22d3ee", rgb: "34, 211, 238" },
  { color: "#a3e635", rgb: "163, 230, 53" },
  { color: "#f472b6", rgb: "244, 114, 182" },
  { color: "#fb7185", rgb: "251, 113, 133" },
  { color: "#fbbf24", rgb: "251, 191, 36" },
];

export function teamAccent(name: string): TeamAccent {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return TEAM_PALETTE[hash % TEAM_PALETTE.length];
}
