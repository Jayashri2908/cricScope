import { Skeleton, SkeletonLines } from "@/components/States";
import styles from "./leaderboards.module.css";

/** Loading skeleton shaped like the leaderboards podium and table. */
export function LeaderboardsSkeleton() {
  return (
    <div className="stack-24" role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading leaderboards…</span>
      <div className="stack-12">
        <div className="stack-4">
          <Skeleton className="skeleton-text" style={{ width: 92, height: 20 }} />
          <Skeleton className="skeleton-text" style={{ width: 280, height: 13 }} />
        </div>
        <ol className={styles.podium}>
          {[0, 1, 2].map((i) => (
            <li key={i}>
              <div className={`panel ${styles.podiumCard}`} aria-hidden="true">
                <div className={styles.podiumTop}>
                  <Skeleton className="skeleton-text" style={{ width: 56, height: 11 }} />
                  <Skeleton className="skeleton-text" style={{ width: 48, height: 11 }} />
                </div>
                <div className={styles.podiumIdentity}>
                  <Skeleton style={{ width: 48, height: 48, borderRadius: 999, flexShrink: 0 }} />
                  <div className="stack-4 grow">
                    <Skeleton className="skeleton-text" style={{ width: "72%", height: 17 }} />
                    <Skeleton className="skeleton-text" style={{ width: "52%", height: 12 }} />
                  </div>
                </div>
                <div className={styles.podiumValueRow}>
                  <Skeleton style={{ width: 96, height: 30 }} />
                  <Skeleton className="skeleton-text" style={{ width: 48, height: 11 }} />
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <div className="panel">
        <Skeleton className="skeleton-text" style={{ width: 148, height: 18, marginBottom: 8 }} />
        <Skeleton className="skeleton-text" style={{ width: "46%", marginBottom: 16 }} />
        <SkeletonLines n={10} />
      </div>
    </div>
  );
}
