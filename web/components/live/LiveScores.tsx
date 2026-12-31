"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { CaretDown, CaretUp, Pause, Play } from "@phosphor-icons/react/dist/ssr";
import { Badge } from "../Badge";
import { Button } from "../Button";
import { Panel } from "../Panel";
import { Skeleton } from "../States";
import {
  teamScoreLines,
  type LiveMatch,
  type LivePayload,
  type LiveResponse,
  type LiveTeam,
} from "@/lib/live";
import styles from "./live.module.css";

/**
 * Live score strip: polls `/api/live` (a cached proxy for CricketData.org) and
 * shows matches in progress, padded with recently finished results so the grid
 * always looks full. Polling pauses while the tab is hidden.
 */

const CARDS_PER_ROW = 3;
const POLL_CHECK_MS = 10_000;
const MIN_POLL_SECONDS = 45;
const ERROR_RETRY_SECONDS = 90;
const UNAVAILABLE = "Live scores are temporarily unavailable.";

function agoText(elapsedMs: number): string {
  const seconds = Math.max(0, Math.round(elapsedMs / 1000));
  if (seconds < 10) return "just now";
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  return `${Math.round(minutes / 60)}h ago`;
}

function MatchCard({ match, live }: { match: LiveMatch; live: boolean }) {
  const lines = useMemo(() => teamScoreLines(match), [match]);
  const teams = match.teams.slice(0, 2);
  const status = match.status || (live ? "In progress" : "Completed");

  return (
    <article
      className={styles.card}
      title={match.name}
      aria-label={`${teams.map((team: LiveTeam) => team.name).join(" vs ")}: ${status}`}
    >
      <div className={styles.cardTop}>
        <Badge tone="neutral">{match.format}</Badge>
        {live ? (
          <span className={styles.livePill}>
            <span className="live-dot" aria-hidden />
            Live
          </span>
        ) : (
          <span className={styles.finalPill}>Result</span>
        )}
      </div>

      <div className={styles.teams}>
        {teams.map((team) => {
          const score = lines.get(team.name) ?? [];
          return (
            <div className={styles.teamRow} key={team.name}>
              <span className={styles.teamName}>
                {team.img ? (
                  // Provider crests/flags; hide cleanly if the host is unreachable.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    className={styles.flag}
                    src={team.img}
                    alt=""
                    width={18}
                    height={18}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={(event) => {
                      event.currentTarget.style.display = "none";
                    }}
                  />
                ) : null}
                <span className={styles.teamNameText}>{team.name}</span>
              </span>
              <span className={styles.teamScore}>
                {score.length > 0 ? score.join(" & ") : live ? "Yet to bat" : "—"}
              </span>
            </div>
          );
        })}
      </div>

      <div className={styles.cardFoot}>
        <span className={`${styles.status} ${live ? styles.statusLive : styles.statusDone}`}>
          {status}
        </span>
        {match.venue ? (
          <span className={styles.venue} title={match.venue}>
            {match.venue}
          </span>
        ) : null}
      </div>
    </article>
  );
}

function SkeletonCard() {
  return (
    <div className={`${styles.card} ${styles.cardSkeleton}`} aria-hidden="true">
      <div className={styles.cardTop}>
        <Skeleton style={{ width: 44, height: 20, borderRadius: 999 }} />
        <Skeleton className="skeleton-text" style={{ width: 40, height: 11 }} />
      </div>
      <div className={styles.teams}>
        <div className={styles.teamRow}>
          <Skeleton className="skeleton-text" style={{ width: "56%", height: 13 }} />
          <Skeleton className="skeleton-text" style={{ width: 64, height: 13 }} />
        </div>
        <div className={styles.teamRow}>
          <Skeleton className="skeleton-text" style={{ width: "46%", height: 13 }} />
          <Skeleton className="skeleton-text" style={{ width: 64, height: 13 }} />
        </div>
      </div>
      <div className={styles.cardFoot}>
        <Skeleton className="skeleton-text" style={{ width: "70%", height: 12 }} />
        <Skeleton className="skeleton-text" style={{ width: "48%", height: 10 }} />
      </div>
    </div>
  );
}

type CardEntry = { match: LiveMatch; live: boolean };

export function LiveScores({ className = "" }: { className?: string }) {
  const [payload, setPayload] = useState<LivePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [paused, setPaused] = useState(false);
  const [now, setNow] = useState(0);

  const ttlRef = useRef(60);
  const lastFetchRef = useRef(0);
  const inFlightRef = useRef(false);
  const aliveRef = useRef(true);
  const pausedRef = useRef(false);
  const gridId = useId();

  const load = useCallback(async (force = false) => {
    if (inFlightRef.current) return;
    if (!force && Date.now() - lastFetchRef.current < ttlRef.current * 1000) return;
    inFlightRef.current = true;
    try {
      const res = await fetch("/api/live", {
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      });
      const json = (await res.json().catch(() => null)) as LiveResponse | null;
      if (!aliveRef.current) return;
      lastFetchRef.current = Date.now();
      if (res.ok && json && json.ok) {
        setPayload(json);
        setError(null);
        ttlRef.current = Math.max(json.ttl, MIN_POLL_SECONDS);
      } else {
        setError(json && !json.ok ? json.error : UNAVAILABLE);
        ttlRef.current = ERROR_RETRY_SECONDS;
      }
    } catch {
      if (!aliveRef.current) return;
      lastFetchRef.current = Date.now();
      setError(UNAVAILABLE);
      ttlRef.current = ERROR_RETRY_SECONDS;
    } finally {
      inFlightRef.current = false;
      if (aliveRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    aliveRef.current = true;
    setNow(Date.now());
    void load(true);

    const tick = () => {
      if (pausedRef.current) return;
      if (document.visibilityState !== "visible") return;
      setNow(Date.now());
      void load();
    };
    const interval = window.setInterval(tick, POLL_CHECK_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      aliveRef.current = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [load]);

  const togglePaused = () => {
    const next = !paused;
    pausedRef.current = next;
    setPaused(next);
    setNow(Date.now());
    if (!next) void load(true);
  };

  const live = payload?.live ?? [];
  const recent = payload?.recent ?? [];

  const cards = useMemo<CardEntry[]>(() => {
    if (!payload) return [];
    const allLive = payload.live;
    if (expanded && allLive.length > CARDS_PER_ROW) {
      const base: CardEntry[] = allLive.map((match) => ({ match, live: true }));
      // Pad with recent results so the expanded grid ends on a full row.
      const target = Math.ceil(base.length / CARDS_PER_ROW) * CARDS_PER_ROW;
      const fill = payload.recent
        .slice(0, Math.max(target - base.length, 0))
        .map((match) => ({ match, live: false }));
      return [...base, ...fill];
    }
    const base: CardEntry[] = allLive
      .slice(0, CARDS_PER_ROW)
      .map((match) => ({ match, live: true }));
    const fill = payload.recent
      .slice(0, Math.max(CARDS_PER_ROW - base.length, 0))
      .map((match) => ({ match, live: false }));
    return [...base, ...fill];
  }, [payload, expanded]);

  if (loading && !payload) {
    return (
      <Panel
        className={`${styles.panel} ${className}`.trim()}
        title="Live scores"
        hint="Checking matches in progress"
      >
        <div
          className={styles.grid}
          role="status"
          aria-live="polite"
          aria-busy="true"
          aria-label="Loading live scores"
        >
          <span className="sr-only">Loading live scores…</span>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </Panel>
    );
  }

  if (!payload) {
    return (
      <Panel
        className={`${styles.panel} ${className}`.trim()}
        title="Live scores"
        hint="Match scores from CricketData.org"
      >
        <div className={styles.unavailable} role="status">
          <p className="body-6 muted">{error ?? UNAVAILABLE}</p>
          <Button variant="secondary" size="sm" onClick={() => void load(true)}>
            Try again
          </Button>
        </div>
      </Panel>
    );
  }

  const liveCount = live.length;
  const hasMoreLive = liveCount > CARDS_PER_ROW;
  const isExpanded = expanded && hasMoreLive;
  const filledRecent = cards.some((entry) => !entry.live);
  const shownLive = cards.filter((entry) => entry.live).length;

  const hint =
    liveCount > 0
      ? `${liveCount} ${liveCount === 1 ? "match" : "matches"} in progress${
          paused ? " · auto-refresh paused" : error ? " · reconnecting…" : " · refreshes automatically"
        }`
      : recent.length > 0
        ? `No match in progress right now · showing recent results${
            paused ? " · auto-refresh paused" : ""
          }`
        : `No match in progress right now${paused ? " · auto-refresh paused" : ""}`;

  const updatedMs = Date.parse(payload.updatedAt);
  const updatedLabel = Number.isFinite(updatedMs)
    ? paused
      ? `Paused · updated ${agoText(now - updatedMs)}`
      : error
        ? `Update paused · ${agoText(now - updatedMs)}`
        : `Updated ${agoText(now - updatedMs)}`
    : "";

  const title = (
    <span className={styles.title}>
      {liveCount > 0 ? <span className={`live-dot ${styles.titleDot}`} aria-hidden /> : null}
      Live scores
    </span>
  );

  return (
    <Panel
      className={`${styles.panel} ${className}`.trim()}
      title={title}
      hint={hint}
      actions={
        <>
          {updatedLabel ? (
            <span
              className={`caption-4 faint ${styles.updated}`}
              title={
                Number.isFinite(updatedMs) ? new Date(updatedMs).toLocaleTimeString() : undefined
              }
            >
              {updatedLabel}
            </span>
          ) : null}
          <Button
            variant="ghost"
            size="sm"
            className={styles.pauseBtn}
            aria-label={paused ? "Resume updates" : "Pause updates"}
            title={paused ? "Resume updates" : "Pause updates"}
            onClick={togglePaused}
          >
            {paused ? (
              <Play size={14} weight="fill" aria-hidden />
            ) : (
              <Pause size={14} weight="fill" aria-hidden />
            )}
          </Button>
        </>
      }
    >
      {cards.length === 0 ? (
        <p className="body-6 muted">
          No match is in progress right now and there are no recent results to show.
        </p>
      ) : (
        <>
          <div className={styles.grid} id={gridId}>
            {cards.map(({ match, live: isLive }) => (
              <MatchCard key={match.id} match={match} live={isLive} />
            ))}
          </div>
          {hasMoreLive ? (
            <div className={styles.more}>
              <span className="caption-4 faint">
                {isExpanded
                  ? `Showing all ${liveCount} live ${liveCount === 1 ? "match" : "matches"}${
                      filledRecent ? " plus recent results" : ""
                    }`
                  : `Showing ${shownLive} of ${liveCount} live matches · T20s listed first`}
              </span>
              <Button
                variant="secondary"
                size="sm"
                aria-expanded={isExpanded}
                aria-controls={gridId}
                onClick={() => setExpanded((value) => !value)}
              >
                {isExpanded ? (
                  <>
                    <CaretUp size={12} weight="bold" aria-hidden />
                    Show fewer
                  </>
                ) : (
                  <>
                    <CaretDown size={12} weight="bold" aria-hidden />
                    Show all {liveCount} live
                  </>
                )}
              </Button>
            </div>
          ) : null}
        </>
      )}
    </Panel>
  );
}
