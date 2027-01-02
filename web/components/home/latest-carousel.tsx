"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { CaretLeft, CaretRight, Pause, Play } from "@phosphor-icons/react/dist/ssr";
import { Badge } from "../Badge";
import { Panel } from "../Panel";
import { EmptyState, ErrorState, Skeleton } from "../States";
import { useData, useReducedMotion } from "../hooks";
import { getLatestHighlights } from "@/lib/data";
import { fmtDate } from "@/lib/format";
import styles from "./home.module.css";

const AUTOPLAY_MS = 6500;

type Slide = { key: string; label: string; content: ReactNode };

/** Overs from legal balls in cricket notation (24 -> "4", 23 -> "3.5"). */
function oversFromBalls(legalBalls: number): string {
  const balls = Math.max(0, Math.trunc(legalBalls));
  const rem = balls % 6;
  return rem ? `${Math.floor(balls / 6)}.${rem}` : String(Math.floor(balls / 6));
}

/**
 * "Spotlight" carousel: top innings, best bowling and the busiest competition
 * in the 30 days leading up to the newest match. Match results stay in the
 * Latest results grid so the two sections do not repeat each other.
 * Auto-advances unless the pointer or keyboard focus is inside, the tab is
 * hidden, or reduced motion is requested; every slide can also be reached
 * manually with the controls, arrow keys or a horizontal swipe.
 */
export function LatestCarousel() {
  const { data, loading, error, reload } = useData(() => getLatestHighlights(), []);
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    const onVisibility = () => setPageVisible(!document.hidden);
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const slides: Slide[] = [];

  if (data) {
    const bat = data.batting?.[0] ?? null;
    if (bat) {
      const strikeRate =
        bat.balls_faced > 0 ? ((bat.runs / bat.balls_faced) * 100).toFixed(1) : "—";
      const opponent =
        bat.opponent || (bat.team1 === bat.team ? bat.team2 : bat.team1);
      const notOut = !bat.is_out;
      slides.push({
        key: `bat-${bat.match_id}-${bat.player_id}`,
        label: `Top innings: ${bat.player_name}, ${bat.runs}${notOut ? "*" : ""} off ${bat.balls_faced}`,
        content: (
          <>
            <div className={styles.slideTop}>
              <Badge tone="lime">Top innings</Badge>
              <span className={styles.slideDate}>{fmtDate(bat.match_date)}</span>
            </div>
            <div className={styles.slideGrid}>
              <div className={styles.slideCopy}>
                <h3 className={styles.slideTitle}>
                  <Link
                    href={`/player?player=${encodeURIComponent(bat.player_id)}`}
                    className={styles.slideTitleLink}
                  >
                    {bat.player_name}
                  </Link>
                </h3>
                <p className={styles.slideSub}>
                  {bat.team}
                  {opponent ? ` vs ${opponent}` : ""}
                  {bat.competition ? ` · ${bat.competition}` : ""}
                </p>
                <div className={styles.slideLinks}>
                  <Link
                    href={`/player?player=${encodeURIComponent(bat.player_id)}`}
                    className="quick-link"
                  >
                    Player profile
                  </Link>
                  <Link
                    href={`/scorecard?match=${encodeURIComponent(bat.match_id)}`}
                    className="quick-link"
                  >
                    Full scorecard
                  </Link>
                </div>
              </div>
              <div className={styles.slideStat}>
                <div className={styles.slideStatValue}>
                  {bat.runs}
                  {notOut ? "*" : ""}
                  <span className={styles.slideStatUnit}>runs</span>
                </div>
                <p className={styles.slideStatMeta}>
                  off {bat.balls_faced} balls · SR {strikeRate}
                </p>
                <p className={styles.slideStatMeta}>
                  {bat.fours} fours · {bat.sixes} sixes
                </p>
              </div>
            </div>
          </>
        ),
      });
    }

    const bowl = data.bowling?.[0] ?? null;
    if (bowl) {
      const overs = oversFromBalls(bowl.legal_balls);
      const economy =
        bowl.legal_balls > 0
          ? ((bowl.runs_conceded * 6) / bowl.legal_balls).toFixed(2)
          : "—";
      const opponent =
        bowl.opponent || (bowl.team1 === bowl.team ? bowl.team2 : bowl.team1);
      slides.push({
        key: `bowl-${bowl.match_id}-${bowl.player_id}`,
        label: `Best bowling: ${bowl.player_name}, ${bowl.wickets}/${bowl.runs_conceded}`,
        content: (
          <>
            <div className={styles.slideTop}>
              <Badge tone="rose">Best bowling</Badge>
              <span className={styles.slideDate}>{fmtDate(bowl.match_date)}</span>
            </div>
            <div className={styles.slideGrid}>
              <div className={styles.slideCopy}>
                <h3 className={styles.slideTitle}>
                  <Link
                    href={`/player?player=${encodeURIComponent(bowl.player_id)}`}
                    className={styles.slideTitleLink}
                  >
                    {bowl.player_name}
                  </Link>
                </h3>
                <p className={styles.slideSub}>
                  {bowl.team}
                  {opponent ? ` vs ${opponent}` : ""}
                  {bowl.competition ? ` · ${bowl.competition}` : ""}
                </p>
                <div className={styles.slideLinks}>
                  <Link
                    href={`/player?player=${encodeURIComponent(bowl.player_id)}`}
                    className="quick-link"
                  >
                    Player profile
                  </Link>
                  <Link
                    href={`/scorecard?match=${encodeURIComponent(bowl.match_id)}`}
                    className="quick-link"
                  >
                    Full scorecard
                  </Link>
                </div>
              </div>
              <div className={styles.slideStat}>
                <div className={styles.slideStatValue}>
                  {bowl.wickets}/{bowl.runs_conceded}
                  <span className={styles.slideStatUnit}>
                    {bowl.wickets === 1 ? "wicket" : "wickets"}
                  </span>
                </div>
                <p className={styles.slideStatMeta}>
                  {overs} overs
                  {bowl.maidens > 0
                    ? ` · ${bowl.maidens} ${bowl.maidens === 1 ? "maiden" : "maidens"}`
                    : ""}{" "}
                  · Econ {economy}
                </p>
              </div>
            </div>
          </>
        ),
      });
    }

    const comp = data.competition;
    if (comp) {
      const compMatch =
        data.latest.find((match) => match.competition === comp.competition) ??
        null;
      slides.push({
        key: `comp-${comp.competition}`,
        label: `Busiest competition: ${comp.competition}, ${comp.matches} matches`,
        content: (
          <>
            <div className={styles.slideTop}>
              <Badge tone="neutral">Busiest competition</Badge>
              <span className={styles.slideDate}>{fmtDate(comp.end_date)}</span>
            </div>
            <div className={styles.slideGrid}>
              <div className={styles.slideCopy}>
                <h3 className={styles.slideTitle}>{comp.competition}</h3>
                <p className={styles.slideSub}>
                  Most matches in the latest 30-day window
                </p>
                <div className={styles.slideLinks}>
                  {compMatch ? (
                    <Link
                      href={`/scorecard?match=${encodeURIComponent(compMatch.match_id)}`}
                      className="quick-link"
                    >
                      Latest: {compMatch.team1} vs {compMatch.team2}
                    </Link>
                  ) : null}
                  <Link href="/scorecard" className="quick-link">
                    Match centre
                  </Link>
                </div>
              </div>
              <div className={styles.slideStat}>
                <div className={styles.slideStatValue}>
                  {comp.matches}
                  <span className={styles.slideStatUnit}>
                    {comp.matches === 1 ? "match" : "matches"}
                  </span>
                </div>
                <p className={styles.slideStatMeta}>
                  {fmtDate(comp.start_date)} to {fmtDate(comp.end_date)}
                </p>
              </div>
            </div>
          </>
        ),
      });
    }
  }

  const count = slides.length;
  const safeIndex = count > 0 ? Math.min(index, count - 1) : 0;
  const autoPlaying =
    playing && !reduced && !hovered && !focused && pageVisible && count > 1;

  useEffect(() => {
    if (!autoPlaying) return;
    const timer = window.setTimeout(() => {
      setIndex((current) => (count > 0 ? (current + 1) % count : 0));
    }, AUTOPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [autoPlaying, count, safeIndex]);

  const goTo = (next: number) => {
    if (count === 0) return;
    setIndex(((next % count) + count) % count);
    setPlaying(false);
  };

  const togglePlaying = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    setPlaying(true);
    setHovered(false);
    setFocused(false);
  };

  return (
    <Panel
      className={styles.carouselPanel}
      title="Spotlight"
      hint="Top innings, best spell and busiest competition from the latest 30 days"
    >
      {loading ? (
        <div
          className={styles.carouselLoading}
          role="status"
          aria-live="polite"
          aria-busy="true"
          aria-label="Loading spotlight highlights"
        >
          <span className="sr-only">Loading spotlight highlights…</span>
          <div className={styles.slideTop}>
            <Skeleton style={{ width: 104, height: 22, borderRadius: 999 }} />
            <Skeleton className="skeleton-text" style={{ width: 72, height: 12 }} />
          </div>
          <div className={styles.slideGrid}>
            <div className={styles.slideCopy}>
              <Skeleton className="skeleton-text" style={{ width: "72%", height: 26 }} />
              <Skeleton className="skeleton-text" style={{ width: "54%", height: 14 }} />
              <Skeleton style={{ width: 140, height: 34, borderRadius: 999 }} />
            </div>
            <Skeleton
              style={{ width: "100%", height: 112, borderRadius: "var(--radius-inner)" }}
            />
          </div>
        </div>
      ) : error ? (
        <ErrorState
          title="Spotlight highlights could not load"
          message={error}
          onRetry={reload}
        />
      ) : count === 0 ? (
        <EmptyState
          title="Nothing new yet"
          message="The database returned no recent matches."
        />
      ) : (
        <div
          className={styles.carousel}
          role="region"
          aria-roledescription="carousel"
          aria-label="Cricket spotlight highlights"
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onFocus={() => setFocused(true)}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
              setFocused(false);
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft") {
              event.preventDefault();
              goTo(safeIndex - 1);
            } else if (event.key === "ArrowRight") {
              event.preventDefault();
              goTo(safeIndex + 1);
            }
          }}
          onTouchStart={(event) => {
            touchStartX.current = event.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(event) => {
            const start = touchStartX.current;
            touchStartX.current = null;
            if (start === null) return;
            const end = event.changedTouches[0]?.clientX;
            if (end === undefined) return;
            const dx = end - start;
            if (Math.abs(dx) < 45) return;
            goTo(safeIndex + (dx < 0 ? 1 : -1));
          }}
        >
          <div
            className={styles.carouselViewport}
            aria-live={autoPlaying ? "off" : "polite"}
          >
            {slides.map((slide, i) => (
              <div
                key={slide.key}
                className={`${styles.slide} ${
                  i === safeIndex ? styles.slideActive : ""
                }`.trim()}
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${count}: ${slide.label}`}
                aria-hidden={i === safeIndex ? undefined : true}
                inert={i === safeIndex ? undefined : true}
              >
                {slide.content}
              </div>
            ))}
          </div>
          <div className={styles.carouselFooter}>
            <span className={styles.carouselCount} aria-hidden="true">
              {safeIndex + 1} / {count}
            </span>
            <div className={styles.carouselDots} role="group" aria-label="Choose slide">
              {slides.map((slide, i) => (
                <button
                  key={slide.key}
                  type="button"
                  className={`${styles.carouselDot} ${
                    i === safeIndex ? styles.carouselDotActive : ""
                  }`.trim()}
                  aria-label={`Show slide ${i + 1} of ${count}: ${slide.label}`}
                  aria-current={i === safeIndex ? "true" : undefined}
                  onClick={() => goTo(i)}
                >
                  <span className={styles.carouselDotMark} aria-hidden="true" />
                </button>
              ))}
            </div>
            <div className={styles.carouselNav}>
              <button
                type="button"
                className={styles.carouselBtn}
                aria-label="Previous slide"
                title="Previous slide"
                onClick={() => goTo(safeIndex - 1)}
              >
                <CaretLeft size={16} weight="bold" aria-hidden="true" />
              </button>
              <button
                type="button"
                className={styles.carouselBtn}
                aria-label="Next slide"
                title="Next slide"
                onClick={() => goTo(safeIndex + 1)}
              >
                <CaretRight size={16} weight="bold" aria-hidden="true" />
              </button>
              {!reduced ? (
                <button
                  type="button"
                  className={styles.carouselBtn}
                  aria-label={
                    playing
                      ? "Pause automatic slide show"
                      : "Start automatic slide show"
                  }
                  title={
                    playing
                      ? "Pause automatic slide show"
                      : "Start automatic slide show"
                  }
                  onClick={togglePlaying}
                >
                  {playing ? (
                    <Pause size={14} weight="fill" aria-hidden="true" />
                  ) : (
                    <Play size={14} weight="fill" aria-hidden="true" />
                  )}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </Panel>
  );
}
