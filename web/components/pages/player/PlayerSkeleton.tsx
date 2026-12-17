import { Skeleton, SkeletonLines } from "@/components/States";
import styles from "./player.module.css";

/** Loading skeleton shaped like the player profile layout. */
export function PlayerSkeleton() {
  return (
    <div className="container section-tight stack-24" aria-busy="true" aria-live="polite">
      <div className="panel stack-16">
        <div className={styles.heroGrid}>
          <div className="row" style={{ alignItems: "flex-start", gap: 16 }}>
            <Skeleton style={{ width: 72, height: 72, borderRadius: 999 }} />
            <div className="stack-8 grow">
              <Skeleton className="skeleton-text" style={{ width: "26%" }} />
              <Skeleton className="skeleton-text" style={{ width: "52%", height: 24 }} />
              <Skeleton className="skeleton-text" style={{ width: "44%" }} />
              <div className="row-8">
                {[64, 88, 76, 56].map((w, i) => (
                  <Skeleton key={i} style={{ width: w, height: 24, borderRadius: 999 }} />
                ))}
              </div>
            </div>
          </div>
          <div className={styles.heroStats}>
            <Skeleton className="skeleton-text" style={{ width: 64 }} />
            <Skeleton style={{ width: 96, height: 32 }} />
            <Skeleton className="skeleton-text" style={{ width: 120 }} />
          </div>
        </div>
      </div>

      <div className={styles.controls}>
        {[0, 1].map((i) => (
          <div className="stack-4" key={i} style={{ flex: "1 1 240px" }}>
            <Skeleton className="skeleton-text" style={{ width: 120 }} />
            <Skeleton style={{ height: 42 }} />
          </div>
        ))}
        <div className="stack-4">
          <Skeleton className="skeleton-text" style={{ width: 60 }} />
          <Skeleton style={{ height: 36, width: 220, borderRadius: 10 }} />
        </div>
      </div>

      <div className="stack-16">
        <div className="kpi-strip">
          {[0, 1, 2, 3, 4].map((i) => (
            <div className="kpi" key={i}>
              <Skeleton className="skeleton-text" style={{ width: "58%" }} />
              <Skeleton style={{ height: 24, width: "42%" }} />
              <Skeleton className="skeleton-text" style={{ width: "48%" }} />
            </div>
          ))}
        </div>
        <div className="kpi-strip">
          {[0, 1, 2, 3, 4].map((i) => (
            <div className="kpi" key={i}>
              <Skeleton className="skeleton-text" style={{ width: "58%" }} />
              <Skeleton style={{ height: 24, width: "42%" }} />
              <Skeleton className="skeleton-text" style={{ width: "48%" }} />
            </div>
          ))}
        </div>
      </div>

      <div className="stack-16">
        <Skeleton style={{ height: 40, width: 420, borderRadius: 10 }} />
        <div className={styles.chartGrid}>
          <div className="panel">
            <Skeleton className="skeleton-text" style={{ width: "40%", marginBottom: 16 }} />
            <Skeleton style={{ height: 300 }} />
          </div>
          <div className="panel">
            <Skeleton className="skeleton-text" style={{ width: "40%", marginBottom: 16 }} />
            <Skeleton style={{ height: 300 }} />
          </div>
        </div>
      </div>

      <div className="panel">
        <Skeleton className="skeleton-text" style={{ width: "30%", marginBottom: 12 }} />
        <SkeletonLines n={3} />
      </div>
    </div>
  );
}
