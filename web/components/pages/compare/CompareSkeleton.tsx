import { Skeleton, SkeletonLines } from "@/components/States";
import styles from "./compare.module.css";

/** Loading skeleton shaped like the compare layout. */
export function CompareSkeleton() {
  return (
    <div className="container section-tight stack-24" aria-busy="true" aria-live="polite">
      <div className="stack-8">
        <Skeleton style={{ width: 208, height: 28, borderRadius: 999 }} />
        <Skeleton className="skeleton-text" style={{ width: "44%", height: 36 }} />
        <Skeleton className="skeleton-text" style={{ width: "78%" }} />
      </div>
      <div className={styles.multi}>
        <Skeleton className="skeleton-text" style={{ width: 132 }} />
        <Skeleton style={{ height: 42 }} />
      </div>
      <div className="stack-4">
        <Skeleton className="skeleton-text" style={{ width: 52 }} />
        <Skeleton style={{ height: 36, width: 340, borderRadius: 10 }} />
      </div>
      <div className="kpi-strip">
        {[0, 1, 2, 3, 4].map((i) => (
          <div className="kpi" key={i}>
            <Skeleton className="skeleton-text" style={{ width: "54%" }} />
            <Skeleton style={{ height: 22, width: "66%" }} />
            <Skeleton className="skeleton-text" style={{ width: "46%" }} />
          </div>
        ))}
      </div>
      <div className={styles.split}>
        <div className="panel">
          <Skeleton className="skeleton-text" style={{ width: "34%", marginBottom: 16 }} />
          <Skeleton style={{ height: 360 }} />
        </div>
        <div className="panel">
          <Skeleton className="skeleton-text" style={{ width: "30%", marginBottom: 16 }} />
          <SkeletonLines n={6} />
        </div>
      </div>
      <div className={styles.cards}>
        {[0, 1, 2].map((i) => (
          <div className="panel" key={i}>
            <div className="row-8" style={{ marginBottom: 12 }}>
              <Skeleton style={{ width: 44, height: 44, borderRadius: 999 }} />
              <div className="stack-4 grow">
                <Skeleton className="skeleton-text" style={{ width: "62%" }} />
                <Skeleton className="skeleton-text" style={{ width: "44%" }} />
              </div>
            </div>
            <SkeletonLines n={5} />
          </div>
        ))}
      </div>
    </div>
  );
}
