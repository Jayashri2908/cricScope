"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { getLeaderboard } from "@/lib/data";
import { fmtInt } from "@/lib/format";
import { Panel } from "../Panel";
import { ErrorState, Skeleton } from "../States";
import { useData } from "../hooks";
import styles from "./home.module.css";

/** Run leaders — top 8 by career runs as a compact list with proportional bars. */
export function RunLeaders() {
  const { data, loading, error, reload } = useData(() => getLeaderboard("Runs", 8), []);
  const leader = data?.[0];

  return (
    <Panel
      className={styles.leadersPanel}
      title="Run leaders"
      hint="Career runs · all T20s"
      actions={
        <Link href="/leaderboards" className="quick-link">
          All leaders
        </Link>
      }
    >
      {loading ? (
        <div
          className={styles.leaderSkeleton}
          role="status"
          aria-live="polite"
          aria-busy="true"
          aria-label="Loading run leaders"
        >
          <span className="sr-only">Loading run leaders…</span>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <div className={styles.leaderLink} key={i} aria-hidden="true">
              <Skeleton style={{ width: 16, height: 10, flexShrink: 0 }} />
              <span className={styles.leaderMain}>
                <span className={styles.leaderLine}>
                  <Skeleton className="skeleton-text" style={{ width: "52%", height: 12 }} />
                  <Skeleton style={{ width: 36, height: 12 }} />
                </span>
                <Skeleton style={{ width: "100%", height: 4, borderRadius: 2, display: "block" }} />
              </span>
            </div>
          ))}
        </div>
      ) : error ? (
        <ErrorState title="The run leaders could not load" message={error} onRetry={reload} />
      ) : !leader || !data ? (
        <ErrorState
          title="No leaderboard data"
          message="The database returned no rows for this metric. Reload to try again."
          onRetry={reload}
        />
      ) : (
        <ol className={styles.leadersList}>
          {data.map((row, index) => {
            const pct = Math.max(0.02, Math.min(1, row.value / (leader.value || 1)));
            return (
              <li className={styles.leaderItem} key={row.id}>
                <Link
                  href={`/player?player=${row.id}`}
                  className={styles.leaderLink}
                  aria-label={`${index + 1}. ${row.name}, ${fmtInt(row.value)} runs`}
                >
                  <span className={styles.leaderRank}>{String(index + 1).padStart(2, "0")}</span>
                  <span className={styles.leaderMain}>
                    <span className={styles.leaderLine}>
                      <span className={styles.leaderName}>{row.name}</span>
                      <span className={styles.leaderValue}>{fmtInt(row.value)}</span>
                    </span>
                    <span className={styles.leaderTrack}>
                      <span
                        className={styles.leaderFill}
                        style={{ "--pct": pct } as CSSProperties}
                      />
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </Panel>
  );
}
