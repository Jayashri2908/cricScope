import type { ReactNode } from "react";
import styles from "./player.module.css";

export type InsightMetric = {
  label: string;
  value: string;
  unit?: string;
  /** True for name-like values (ground, opponent) rendered in the body font. */
  text?: boolean;
  title?: string;
};

/**
 * Shared insight strip for the Form, Venues and Matchups analytics tabs.
 * One headline row of computed numbers, a one-line evidence caption and an
 * optional trailing control (the Form range switcher).
 */
export function InsightHeader({
  kicker,
  icon,
  metrics,
  evidence,
  actions,
}: {
  kicker: string;
  icon?: ReactNode;
  metrics: InsightMetric[];
  evidence: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section className={styles.insightStrip} aria-label={`${kicker} summary`}>
      {icon ? (
        <span className={styles.insightIcon} aria-hidden>
          {icon}
        </span>
      ) : null}
      <div className={styles.insightBody}>
        <span className={styles.insightKicker}>{kicker}</span>
        <dl className={styles.insightMetrics}>
          {metrics.map((metric) => (
            <div className={styles.insightMetric} key={metric.label}>
              <dt>{metric.label}</dt>
              <dd title={metric.title ?? metric.value}>
                <span className={metric.text ? styles.insightText : styles.insightValue}>
                  {metric.value}
                </span>
                {metric.unit ? <span className={styles.insightUnit}>{metric.unit}</span> : null}
              </dd>
            </div>
          ))}
        </dl>
        <p className={styles.insightEvidence}>{evidence}</p>
      </div>
      {actions ? <div className={styles.insightActions}>{actions}</div> : null}
    </section>
  );
}
