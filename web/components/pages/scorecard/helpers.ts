import { toInt } from "@/lib/data";
import { fmtInt } from "@/lib/format";
import type { BattingRow, MatchListRow } from "@/lib/types";

/** Defensive string read: Row fields arrive as unknown. */
export function str(value: unknown): string {
  if (value === null || value === undefined) return "";
  return typeof value === "string" ? value : String(value);
}

/** Truthiness that matches the Streamlit view (booleans or 0/1). */
export function isTrue(value: unknown): boolean {
  return value === true || value === 1 || value === "true";
}

/** "YYYY-MM-DD 00:00:00" → "YYYY-MM-DD". */
export function date10(value: unknown): string {
  return str(value).slice(0, 10);
}

/** Select label, identical to the Streamlit _label. */
export function matchLabel(row: MatchListRow): string {
  return `${date10(row.match_date)} · ${row.team1} vs ${row.team2} · ${row.competition || "T20"}`;
}

/** "187/3 (19.3)" scoreline; em dash when the runs total is missing. */
export function scoreline(
  runs: number | null,
  wickets: number | null,
  overs: number | null,
): string {
  if (runs === null) return "—";
  return `${fmtInt(runs)}/${fmtInt(wickets ?? 0)} (${overs ?? 0})`;
}

/** Result chip text, identical to the Streamlit view. */
export function resultText(
  row: Pick<MatchListRow, "winner" | "outcome_type" | "win_by_runs" | "win_by_wickets">,
): string {
  if (row.winner) {
    const runs = toInt(row.win_by_runs);
    const wickets = toInt(row.win_by_wickets);
    if (runs > 0) return `${row.winner} won by ${fmtInt(runs)} runs`;
    if (wickets > 0) return `${row.winner} won by ${fmtInt(wickets)} wickets`;
    return `${row.winner} won`;
  }
  return str(row.outcome_type).toLowerCase() === "tie" ? "Match tied" : "No result";
}

/** Python str.title() equivalent. */
export function titleCase(value: string): string {
  return value.replace(/\w\S*/g, (word) => word.charAt(0).toUpperCase() + word.slice(1));
}

/** Dismissal text, ported line for line from the Streamlit _dismissal_text. */
export function dismissalText(row: BattingRow): string {
  if (isTrue(row.retired_hurt)) return "retired hurt";
  if (isTrue(row.retired_not_out)) return "retired not out";
  if (isTrue(row.not_out) || !isTrue(row.is_out)) return "not out";
  const kind = (str(row.dismissal_kind) || "out").toLowerCase();
  const bowler = str(row.bowler_name).trim();
  const fielder = str(row.fielder_name).trim();
  if (kind === "caught") return `c ${fielder ? `${fielder} ` : ""}b ${bowler}`.trim();
  if (kind === "caught and bowled") return `c & b ${bowler}`.trim();
  if (kind === "bowled") return `b ${bowler}`.trim();
  if (kind === "lbw") return `lbw b ${bowler}`.trim();
  if (kind === "stumped") return `st ${fielder} b ${bowler}`.trim();
  if (kind === "run out") return fielder ? `run out (${fielder})` : "run out";
  if (kind === "hit wicket") return `hit wicket b ${bowler}`.trim();
  if (kind === "retired out") return "retired out";
  if (kind === "obstructing the field") return "obstructing the field";
  return titleCase(kind);
}
