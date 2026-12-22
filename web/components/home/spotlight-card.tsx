"use client";

import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { getPlayer } from "@/lib/data";
import { PLAYER_META } from "@/lib/constants";
import { fmtDec, fmtInt, initials } from "@/lib/format";
import { LinkButton } from "../Button";
import { Panel } from "../Panel";
import { EmptyState, ErrorState, Skeleton } from "../States";
import { useData } from "../hooks";
import styles from "./home.module.css";

/**
 * Spotlight identity card for the hero featuring Virat Kohli.
 * Uses his verified shirt number on the jersey tile; falls back to a monogram.
 */
export function SpotlightCard() {
  const { data, loading, error, reload } = useData(() => getPlayer("ba607b88"), []);

  return (
    <Panel as="article" tone="focal" className={styles.spotlight} aria-label="Spotlight player">
      {loading ? (
        <div
          className={styles.spotlightSkeleton}
          role="status"
          aria-live="polite"
          aria-busy="true"
          aria-label="Loading spotlight player"
        >
          <span className="sr-only">Loading spotlight player…</span>
          <div className={styles.spotlightTop}>
            <Skeleton style={{ width: 72, height: 72, borderRadius: 16, flexShrink: 0 }} />
            <div className={styles.spotlightIdentity}>
              <Skeleton className="skeleton-text" style={{ width: 124, height: 10 }} />
              <Skeleton className="skeleton-text" style={{ width: "64%", height: 24, marginTop: 4 }} />
              <Skeleton className="skeleton-text" style={{ width: "46%", height: 14, marginTop: 2 }} />
            </div>
          </div>
          <div className={styles.spotlightPrimary}>
            <div className={styles.spotlightRunsHead}>
              <Skeleton className="skeleton-text" style={{ width: 76, height: 12 }} />
              <Skeleton className="skeleton-text" style={{ width: 46, height: 10 }} />
            </div>
            <Skeleton style={{ width: 128, height: 40, marginTop: 4 }} />
          </div>
          <div className={styles.spotlightStats}>
            {[0, 1, 2].map((i) => (
              <div className={styles.stat} key={i}>
                <Skeleton className="skeleton-text" style={{ width: 56, height: 11 }} />
                <Skeleton className="skeleton-text" style={{ width: 44, height: 22, marginTop: 4 }} />
              </div>
            ))}
          </div>
          <div className={styles.spotlightFoot}>
            <Skeleton className="skeleton-text" style={{ width: 148, height: 12 }} />
            <Skeleton style={{ width: 150, height: 34, borderRadius: 8 }} />
          </div>
        </div>
      ) : error ? (
        <ErrorState title="The spotlight could not load" message={error} onRetry={reload} />
      ) : !data ? (
        <EmptyState
          title="Spotlight unavailable"
          message="This player profile could not be found in the database."
        />
      ) : (
        <div className={styles.spotlightInner}>
          <div className={styles.spotlightTop}>
            <div className={styles.jersey} aria-hidden="true">
              {PLAYER_META[data.id]?.shirtNumber !== undefined ? (
                <>
                  <span className={styles.jerseyInitials}>{initials(data.name)}</span>
                  <span className={styles.jerseyNo}>{PLAYER_META[data.id]?.shirtNumber}</span>
                </>
              ) : (
                <span className={styles.jerseyMonogram}>{initials(data.name)}</span>
              )}
            </div>
            <div className={styles.spotlightIdentity}>
              <span className={styles.spotlightKicker}>Spotlight · All T20s</span>
              <h2 className={styles.spotlightName}>{data.name}</h2>
              <span className={styles.spotlightMeta}>
                {[data.country, data.team].filter(Boolean).join(" · ") || "Cricsheet identity"}
              </span>
            </div>
          </div>

          <div className={styles.spotlightPrimary}>
            <div className={styles.spotlightRunsHead}>
              <span className={styles.runsLabel}>Career runs</span>
              <span className={styles.runsScope}>All T20s</span>
            </div>
            <span className={styles.runsValue}>{fmtInt(data.runs)}</span>
          </div>

          <dl className={styles.spotlightStats}>
            <div className={styles.stat}>
              <dt>Strike rate</dt>
              <dd>{fmtDec(data.strike_rate)}</dd>
            </div>
            <div className={styles.stat}>
              <dt>Wickets</dt>
              <dd>{fmtInt(data.wickets)}</dd>
            </div>
            <div className={styles.stat}>
              <dt>Matches</dt>
              <dd>{fmtInt(data.matches)}</dd>
            </div>
          </dl>

          <div className={styles.spotlightFoot}>
            <span className={styles.spotlightNote}>Cricsheet career record</span>
            <LinkButton href={`/player?player=${data.id}`} variant="secondary" size="sm">
              Open full profile
              <ArrowRight size={14} weight="bold" aria-hidden />
            </LinkButton>
          </div>
        </div>
      )}
    </Panel>
  );
}
