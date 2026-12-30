"use client";

import { LinkButton } from "../Button";
import { FieldLines } from "./field-lines";
import styles from "./home.module.css";

/** Hero copy + Field lines visual. */
export function Hero() {
  return (
    <section className={styles.heroSection} aria-labelledby="home-title">
      <div className={styles.heroGrid}>
        <header className={styles.heroCopy}>
          <div>
            <span className="eyebrow">Cricsheet ball-by-ball · Six competitions</span>
          </div>
          <h1 className={styles.heroTitle} id="home-title">
            <span className={styles.titleLine}>Every innings.</span>
            <span className={`${styles.titleLine} ${styles.titleCool}`}>Every phase.</span>
            <span className={`${styles.titleLine} ${styles.titleWarm}`}>One profile.</span>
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
        </header>
        <FieldLines />
      </div>
    </section>
  );
}
