/**
 * Deterministic generated identity colours for team names.
 * Not official kit colours — just a stable accent per name so the same side
 * reads consistently on the scoreboard, teams header and tournament cards.
 */
export type TeamAccent = { color: string; rgb: string };

const TEAM_PALETTE: TeamAccent[] = [
  { color: "#5fd4ff", rgb: "95, 212, 255" },
  { color: "#facc15", rgb: "250, 204, 21" },
  { color: "#f472b6", rgb: "244, 114, 182" },
  { color: "#a78bfa", rgb: "167, 139, 250" },
  { color: "#fb923c", rgb: "251, 146, 60" },
];

export function teamAccent(name: string): TeamAccent {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return TEAM_PALETTE[hash % TEAM_PALETTE.length];
}
