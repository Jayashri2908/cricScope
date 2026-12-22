"use client";

import { DataGate } from "../DataGate";
import { Reveal } from "../Reveal";
import { Hero } from "./hero";
import { DeliveryLab } from "./delivery-lab";
import { PlayerSearch } from "./player-search";
import { FeaturedTiles } from "./featured-tiles";
import { RunLeaders } from "./run-leaders";
import { LatestResults } from "./latest-results";
import { FeatureGrid } from "./feature-grid";
import { Closing } from "./closing";
import styles from "./home.module.css";

/**
 * Home page.
 * DataGate initialises the DuckDB-WASM runtime once; each section below
 * fetches its own slice with its own skeleton and error state.
 */
export function HomeView() {
  return (
    <DataGate>
      <div className="container">
        <Hero />
        <Reveal>
          <DeliveryLab />
        </Reveal>
        <Reveal>
          <section className={styles.bentoSection} aria-labelledby="bento-title">
            <h2 id="bento-title" className="sr-only">
              Explore players, leaders and recent results
            </h2>
            <div className={styles.bento}>
              <div className={styles.bentoMain}>
                <PlayerSearch />
                <FeaturedTiles />
              </div>
              <div className={styles.bentoRail}>
                <RunLeaders />
              </div>
              <div className={styles.bentoWide}>
                <LatestResults />
              </div>
            </div>
          </section>
        </Reveal>
        <Reveal delay={80}>
          <FeatureGrid />
        </Reveal>
        <Closing />
      </div>
    </DataGate>
  );
}
