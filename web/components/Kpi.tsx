import type { ReactNode } from "react";

type Accent = "cyan" | "lime" | "pink" | "neutral";

const ACCENT_COLOR: Record<Accent, string> = {
  cyan: "var(--cyan)",
  lime: "var(--lime)",
  pink: "var(--pink)",
  neutral: "var(--text-1)",
};

export type StatCardProps = {
  label: ReactNode;
  value: ReactNode;
  /** Helper text under the value (e.g. "ball-by-ball records"). */
  helper?: ReactNode;
  accent?: Accent;
  /** Lead metric gets the azure accent rail. */
  primary?: boolean;
};

/** One KPI tile: label caption, mono value, muted helper. */
export function StatCard({ label, value, helper, accent = "neutral", primary = false }: StatCardProps) {
  return (
    <div className={primary ? "kpi kpi-primary" : "kpi"}>
      <span className="caption-3 muted">{label}</span>
      <span className="kpi-value" style={{ color: ACCENT_COLOR[accent] }}>
        {value}
      </span>
      {helper ? <span className="caption-4 faint">{helper}</span> : null}
    </div>
  );
}

/** Responsive KPI strip — pass ready-made StatCards or use the helper props. */
export function KpiGrid({
  items,
  className = "",
  primary = false,
}: {
  items: StatCardProps[];
  className?: string;
  /** Marks the first stat as the lead metric for this strip. */
  primary?: boolean;
}) {
  return (
    <div className={`kpi-strip ${className}`.trim()}>
      {items.map((item, i) => (
        <StatCard key={i} {...item} primary={item.primary ?? (primary && i === 0)} />
      ))}
    </div>
  );
}
