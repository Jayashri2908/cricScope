import { Skeleton, SkeletonLines } from "@/components/States";
import styles from "./leaderboards.module.css";

/** Loading skeleton shaped like the leaderboards layout. */
export function LeaderboardsSkeleton() {
  return (
    <div className="container section-tight stack-24" aria-busy="true" aria-live="polite">
      <div className="stack-8">
        <Skeleton style={{ width: 168, height: 28, borderRadius: 999 }} />
        <Skeleton className="skeleton-text" style={{ width: "46%", height: 36 }} />
        <Skeleton className="skeleton-text" style={{ width: "72%" }} />
      </div>
      <div className="stack-4">
        <Skeleton className="skeleton-text" style={{ width: 48 }} />
        <Skeleton style={{ height: 36, width: 340, borderRadius: 10 }} />
      </div>
      <div className="kpi-strip">
        {[0, 1, 2, 3, 4].map((i) => (
          <div className="kpi" key={i}>
            <Skeleton className="skeleton-text" style={{ width: "52%" }} />
            <Skeleton style={{ height: 24, width: "64%" }} />
            <Skeleton className="skeleton-text" style={{ width: "44%" }} />
          </div>
        ))}
      </div>
      <div className={styles.split}>
        <div className="panel">
          <Skeleton className="skeleton-text" style={{ width: "36%", marginBottom: 16 }} />
          <Skeleton style={{ height: 380 }} />
        </div>
        <div className="panel">
          <Skeleton className="skeleton-text" style={{ width: "24%", marginBottom: 16 }} />
          <SkeletonLines n={8} />
        </div>
      </div>
    </div>
  );
}
