import type { ReactNode } from "react";
import { resultToken } from "@/lib/format";

export type Tone = "cyan" | "lime" | "pink" | "rose" | "amber" | "neutral";

/** Small pill label (role, competition, meta). */
export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

/** Alias for Badge — chips and badges share one visual language. */
export function Chip({ tone, children }: { tone?: Tone; children: ReactNode }) {
  return <Badge tone={tone}>{children}</Badge>;
}

/** Match result chip: W (lime) / L (rose) / T (cyan) / NR (neutral). */
export function ResultChip({ result }: { result: string | null | undefined }) {
  const token = resultToken(result);
  const label = token === "N" ? "NR" : token;
  return (
    <span className={`result-chip result-${token}`} aria-label={label}>
      {label}
    </span>
  );
}
