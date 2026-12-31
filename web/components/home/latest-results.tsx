"use client";

import Link from "next/link";
import { Badge } from "../Badge";
import { Panel } from "../Panel";
import { EmptyState, ErrorState, Skeleton } from "../States";
import { useData } from "../hooks";
import { listMatches } from "@/lib/data";
import { LEAGUE_LABELS } from "@/lib/constants";
import { fmtDate } from "@/lib/format";
import { scoreline, resultText } from "../pages/scorecard/helpers";
import styles from "./home.module.css";

const LIMIT = 8;

/** Latest results — the newest eight matches across every covered competition. */
export function LatestResults() {
  const { data, loading, error, reload } = useData(() => listMatches(null, "", LIMIT), []);

  return (
    <Panel
      className={styles.resultsPanel}
      title="Latest results"
      hint="Eight newest matches across every covered competition"
      actions={
        <Link href="/scorecard" className="quick-link">
          Match centre
        </Link>
      }
    >
      {loading ? (
        <div
          className={styles.resultsGrid}
          role="status"
          aria-live="polite"
          aria-busy="true"
          aria-label="Loading latest results"
        >
          <span className="sr-only">Loading latest results…</span>
          {Array.from({ length: LIMIT }, (_, i) => (
            <div
              className={`${styles.resultCard} ${styles.resultSkeleton}`}
              key={i}
              aria-hidden="true"
            >
              <div className={styles.resultTop}>
                <Skeleton style={{ width: 52, height: 20, borderRadius: 999 }} />
                <Skeleton className="skeleton-text" style={{ width: 58, height: 11 }} />
              </div>
              <div className={styles.resultTeams}>
                <div className={styles.teamRow}>
                  <Skeleton className="skeleton-text" style={{ width: "58%", height: 13 }} />
                  <Skeleton className="skeleton-text" style={{ width: 54, height: 13 }} />
                </div>
                <div className={styles.teamRow}>
                  <Skeleton className="skeleton-text" style={{ width: "46%", height: 13 }} />
                  <Skeleton className="skeleton-text" style={{ width: 54, height: 13 }} />
                </div>
              </div>
              <div className={styles.resultFoot}>
                <Skeleton className="skeleton-text" style={{ width: "68%", height: 12 }} />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <ErrorState title="Latest results could not load" message={error} onRetry={reload} />
      ) : !data || data.length === 0 ? (
        <EmptyState title="No recent matches" message="The database returned no match results." />
      ) : (
        <div className={styles.resultsGrid}>
          {data.map((match) => {
            const leagueLabel =
              (match.league_id && LEAGUE_LABELS[match.league_id]) || match.competition || "T20";
            const outcomeClass = match.winner
              ? styles.outcomeWin
              : String(match.outcome_type).toLowerCase() === "tie"
                ? styles.outcomeTie
                : styles.outcomeNoResult;
            const outcome = resultText(match);
            return (
              <Link
                key={match.match_id}
                href={`/scorecard?match=${encodeURIComponent(match.match_id)}`}
                className={styles.resultCard}
                aria-label={`${match.team1} vs ${match.team2}, ${fmtDate(match.match_date)}: ${outcome}`}
              >
                <div className={styles.resultTop}>
                  <Badge tone="neutral">{leagueLabel}</Badge>
                  <span className={styles.resultDate}>{fmtDate(match.match_date)}</span>
                </div>
                <div className={styles.resultTeams}>
                  <div
                    className={`${styles.teamRow} ${
                      match.winner === match.team1 ? styles.teamWinner : ""
                    }`.trim()}
                  >
                    <span className={styles.teamName} title={match.team1}>
                      {match.team1}
                    </span>
                    <span className={styles.teamScore}>
                      {scoreline(match.team1_runs, match.team1_wickets, match.team1_overs)}
                    </span>
                  </div>
                  <div
                    className={`${styles.teamRow} ${
                      match.winner === match.team2 ? styles.teamWinner : ""
                    }`.trim()}
                  >
                    <span className={styles.teamName} title={match.team2}>
                      {match.team2}
                    </span>
                    <span className={styles.teamScore}>
                      {scoreline(match.team2_runs, match.team2_wickets, match.team2_overs)}
                    </span>
                  </div>
                </div>
                <div className={styles.resultFoot}>
                  <span className={`${styles.resultOutcome} ${outcomeClass}`}>{outcome}</span>
                  {match.super_over ? <Badge tone="pink">Super Over</Badge> : null}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </Panel>
  );
}
