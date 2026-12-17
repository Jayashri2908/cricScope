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
};

/** One KPI tile: label caption, mono value, muted helper. */
export function StatCard({ label, value, helper, accent = "neutral" }: StatCardProps) {
  return (
    <div className="kpi">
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
}: {
  items: StatCardProps[];
  className?: string;
}) {
  return (
    <div className={`kpi-strip ${className}`.trim()}>
      {items.map((item, i) => (
        <StatCard key={i} {...item} />
      ))}
    </div>
  );
}
