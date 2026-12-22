"use client";

import { dataStatus } from "@/lib/data";
import type { ReactNode } from "react";
import { useData } from "./hooks";
import { ErrorState, Skeleton, SkeletonLines } from "./States";

type DataGateProps = {
  children: ReactNode;
  /** Loading copy under the brand mark. */
  label?: string;
};

/**
 * App-level database gate. Call `dataStatus()` once so the DuckDB WASM
 * runtime initialises before any page content renders; show a branded
 * loading state (never a flash) and a specific error UI with retry.
 *
 * Wrap page content with <DataGate> in every data-driven route.
 */
export function DataGate({ children, label = "Preparing the CricScope database" }: DataGateProps) {
  const { loading, error, reload } = useData(() => dataStatus(), []);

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
