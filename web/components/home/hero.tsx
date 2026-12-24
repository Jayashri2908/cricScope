"use client";

import { LinkButton } from "../Button";
import { KpiGrid } from "../Kpi";
import { Skeleton } from "../States";
import { useData } from "../hooks";
import { FORMATS } from "@/lib/constants";
import { dataStatus } from "@/lib/data";
import { fmtCompact, fmtInt } from "@/lib/format";
import { SpotlightCard } from "./spotlight-card";
import { FieldLines } from "./field-lines";
import styles from "./home.module.css";

/** Hero copy + spotlight identity card + live coverage stats. */
export function Hero() {
  return (
    <section className={styles.heroSection} aria-labelledby="home-title">
      <div className={styles.heroGrid}>
        <header className={styles.heroCopy}>
          <div>
            <span className="eyebrow">Cricsheet ball-by-ball · Six competitions</span>
          </div>
          <h1 className={styles.heroTitle} id="home-title">
            Every innings.
            <br />
            <span className="grad-text">Every phase.</span>
            <br />
            One profile.
          </h1>
          <p className={styles.proof}>
            T20 career, phase and form analytics, computed live in your browser from every
            covered innings.
          </p>
          <div className={styles.heroActions}>
            <LinkButton href="/player?player=ba607b88" variant="primary" size="md">
              Explore Virat Kohli
            </LinkButton>
            <LinkButton href="/leaderboards" variant="secondary" size="md">
              View leaderboards
            </LinkButton>
            <LinkButton href="/compare" variant="secondary" size="md">
              Compare players
            </LinkButton>
            <LinkButton href="/scorecard" variant="secondary" size="md">
              Match centre
            </LinkButton>
          </div>
          <FieldLines />
        </header>
        <SpotlightCard />
      </div>
      <HeroStats />
    </section>
  );
}

/** Live coverage numbers from dataStatus(); skeletons until the fetch lands. */
function HeroStats() {
  const { data, loading } = useData(() => dataStatus(), []);

  if (loading || !data) {
    return (
      <div className={`kpi-strip ${styles.heroStats}`} role="status" aria-live="polite" aria-busy="true">
        <span className="sr-only">Loading coverage statistics…</span>
        {[0, 1, 2, 3].map((index) => (
          <div className="kpi" key={index}>
            <Skeleton className="skeleton-text" style={{ width: "56%", height: 14 }} />
            <Skeleton style={{ height: 28, width: "40%" }} />
            <Skeleton className="skeleton-text" style={{ width: "70%", height: 12 }} />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className={styles.heroStats}>
      <KpiGrid
        primary
        items={[
          { label: "Matches parsed", value: fmtInt(data.matches), helper: "every covered T20", accent: "cyan" },
          { label: "Deliveries", value: fmtCompact(data.deliveries), helper: "ball-by-ball records", accent: "lime" },
          { label: "Players", value: fmtInt(data.players), helper: "Cricsheet identities", accent: "pink" },
          {
            label: "Competitions",
            value: String(FORMATS.length - 1),
            helper: "T20Is + 5 leagues",
            accent: "neutral",
          },
        ]}
      />
    </div>
  );
}
