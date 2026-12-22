"use client";

import { dataStatus } from "@/lib/data";
import type { ReactNode } from "react";
import { useCallback } from "react";
import { useData } from "@/components/hooks";
import { ErrorState, Skeleton, SkeletonLines } from "@/components/States";

type LocalDataGateProps = {
  children: ReactNode;
  /** Loading copy under the brand mark. */
  label?: string;
};

/**
 * Page-local copy of the shared DataGate. The shared component passes an
 * inline loader to useData, whose effect depends on the loader identity —
 * an inline arrow re-runs the effect every render (infinite refetch loop).
 * This copy memoizes the loader with useCallback so the gate settles.
 * Kept page-local because shared components are outside this lane's scope.
 */
export function LocalDataGate({
  children,
  label = "Preparing the CricScope database",
}: LocalDataGateProps) {
  const load = useCallback(() => dataStatus(), []);
  const { loading, error, reload } = useData(load, []);

  if (error) {
    return (
      <div className="container section">
        <ErrorState
          title="The database could not be loaded"
          message={
            <>
              CricScope runs on a DuckDB database that initialises in your browser. It failed to
              start, so no data is available. {error}
            </>
          }
          onRetry={reload}
        />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="container section" role="status" aria-busy="true" aria-live="polite">
        <span className="sr-only">Loading CricScope data…</span>
        <div className="stack-24">
          <div className="stack-8" style={{ alignItems: "center", padding: "40px 0 8px" }}>
            <div className="brand-mark" style={{ width: 56, height: 56, borderRadius: 16, fontSize: 20 }}>
              CS
            </div>
            <span className="title-4 muted">{label}…</span>
            <span className="caption-4 faint">
              Ball-by-ball records · 6,293 matches · first load may take a few seconds
            </span>
          </div>
          <div className="kpi-strip">
            {[0, 1, 2, 3].map((i) => (
              <div className="kpi" key={i}>
                <Skeleton className="skeleton-text" style={{ width: "56%" }} />
                <Skeleton style={{ height: 24, width: "40%" }} />
              </div>
            ))}
          </div>
          <div className="panel">
            <SkeletonLines n={4} />
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
