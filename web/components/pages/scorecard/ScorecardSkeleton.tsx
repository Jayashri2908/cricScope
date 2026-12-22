"use client";

import { SkeletonLines } from "@/components/States";
import { MatchDetailSkeleton } from "./MatchDetail";
import styles from "./scorecard.module.css";

/** Suspense fallback shaped like the scorecard page (hero, filters, detail). */
export function ScorecardSkeleton() {
  return (
    <div className="section" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading match scorecard…</span>
      <div className="container stack-24" aria-hidden="true">
        <div className="hero-copy stack-16">
          <span className="skeleton skeleton-text" style={{ width: 200 }} />
          <span className="skeleton" style={{ height: 44, width: "70%" }} />
          <span className="skeleton skeleton-text" style={{ width: "58%" }} />
        </div>

        <div className="panel stack-16">
          <span className="skeleton" style={{ height: 20, width: 140 }} />
          <div className={styles.filters}>
            <span className="skeleton" style={{ height: 38 }} />
            <span className="skeleton" style={{ height: 38 }} />
          </div>
          <span className="skeleton" style={{ height: 38, width: "100%" }} />
          <SkeletonLines n={3} />
        </div>

        <MatchDetailSkeleton />
      </div>
    </div>
  );
}
