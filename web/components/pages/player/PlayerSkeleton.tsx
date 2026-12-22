import { Skeleton } from "@/components/States";
import styles from "./player.module.css";

/** Loading skeleton shaped like the player profile layout. */
export function PlayerSkeleton() {
  return (
    <div className="container section-tight stack-24" role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading player profile…</span>
      {/* Hero identity card */}
      <div className="panel panel-focal">
        <div className={styles.heroGrid}>
          <div className={styles.heroIdentity}>
            <Skeleton style={{ width: 104, height: 104, borderRadius: 22, flexShrink: 0 }} />
            <div className="stack-8 grow">
              <Skeleton style={{ width: 190, height: 24, borderRadius: 999 }} />
              <Skeleton className="skeleton-text" style={{ width: "48%", height: 30 }} />
              <Skeleton className="skeleton-text" style={{ width: "40%" }} />
              <div className="row-8 row-wrap">
                {[84, 76, 60].map((w, i) => (
                  <Skeleton key={i} style={{ width: w, height: 24, borderRadius: 999 }} />
                ))}
              </div>
            </div>
          </div>
          <div className={styles.heroSide}>
            <div className={styles.heroStats}>
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} style={{ height: 58, borderRadius: 0 }} />
              ))}
            </div>
            <div className={styles.heroQuiet}>
              <Skeleton style={{ width: 104, height: 32, borderRadius: 999 }} />
              <Skeleton style={{ width: 132, height: 24, borderRadius: 999 }} />
            </div>
          </div>
        </div>
      </div>

      {/* Sticky toolbar */}
      <div className="panel stack-8">
        <div className={styles.toolbarControls}>
          <Skeleton style={{ height: 36, flex: "1 1 170px", maxWidth: 230 }} />
          <Skeleton style={{ height: 36, flex: "1.3 1 200px" }} />
          <Skeleton style={{ height: 36, flex: "1 1 280px" }} />
          <Skeleton style={{ height: 36, width: 124, borderRadius: 8 }} />
        </div>
        <Skeleton style={{ height: 28, width: "72%", maxWidth: 520 }} />
      </div>

      {/* Signal cards */}
      <div className={styles.signalGrid}>
        {[0, 1, 2].map((i) => (
          <div className="panel" key={i}>
            <Skeleton className="skeleton-text" style={{ width: "38%", height: 12 }} />
            <Skeleton style={{ width: "42%", height: 38, marginTop: 8 }} />
            <Skeleton style={{ width: "56%", height: 22, borderRadius: 999, marginTop: 8 }} />
            <Skeleton className="skeleton-text" style={{ width: "94%", marginTop: 10 }} />
            <Skeleton className="skeleton-text" style={{ width: "68%" }} />
            <Skeleton style={{ width: "100%", height: 6, borderRadius: 999, marginTop: 18 }} />
          </div>
        ))}
      </div>

      {/* KPI grids */}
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

      {/* Overview bento */}
      <div className={styles.bento}>
        <div className="panel">
          <Skeleton className="skeleton-text" style={{ width: "40%", marginBottom: 16 }} />
          <Skeleton style={{ height: 300 }} />
        </div>
        <div className={styles.bentoCol}>
          <div className="panel">
            <Skeleton className="skeleton-text" style={{ width: "52%", marginBottom: 16 }} />
            <Skeleton style={{ height: 220 }} />
          </div>
          <div className="panel">
            <Skeleton className="skeleton-text" style={{ width: "52%", marginBottom: 16 }} />
            <Skeleton style={{ height: 220 }} />
          </div>
        </div>
      </div>

      {/* Share footer */}
      <div className="panel">
        <Skeleton className="skeleton-text" style={{ width: "30%", marginBottom: 12 }} />
        <Skeleton className="skeleton-text" style={{ width: "70%" }} />
      </div>
    </div>
  );
}
