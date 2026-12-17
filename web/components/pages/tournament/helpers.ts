/** Defensive string read: API rows may carry unknown/null fields. */
export function str(value: unknown): string {
  if (value === null || value === undefined) return "";
  return typeof value === "string" ? value : String(value);
}

/** "YYYY-MM-DD 00:00:00" → "YYYY-MM-DD". */
export function date10(value: unknown): string {
  return str(value).slice(0, 10);
}

/** "dd MMM yyyy" from "YYYY-MM-DD …", computed without Date to stay UTC safe. */
const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export function shortDate(value: unknown): string {
  const raw = str(value);
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
  if (!match) return raw;
  const month = Number(match[2]);
  if (month < 1 || month > 12) return raw;
  return `${match[3]} ${MONTHS[month - 1]} ${match[1]}`;
}

/** Result text for tournament match tables, ported from the Streamlit _result_text. */
export function tournamentResultText(row: {
  winner: string | null;
  outcome_type: string | null;
  win_by_runs: number | null;
  win_by_wickets: number | null;
  super_over: boolean;
}): string {
  if (!row.winner) {
    const outcome = str(row.outcome_type);
    return outcome ? titleCase(outcome) : "No result";
  }
  const runs = row.win_by_runs ?? 0;
  const wickets = row.win_by_wickets ?? 0;
  let text: string;
  if (runs > 0) text = `${row.winner} won by ${runs} ${runs === 1 ? "run" : "runs"}`;
  else if (wickets > 0) text = `${row.winner} won by ${wickets} ${wickets === 1 ? "wicket" : "wickets"}`;
  else text = `${row.winner} won`;
  return row.super_over ? `${text} (SO)` : text;
}

/** Python str.title() equivalent. */
export function titleCase(value: string): string {
  return value.replace(/\w\S*/g, (word) => word.charAt(0).toUpperCase() + word.slice(1));
}
