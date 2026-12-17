"use client";

import { DataGate } from "../DataGate";
import { Reveal } from "../Reveal";
import { Hero } from "./hero";
import { PlayerSearch } from "./player-search";
import { FeaturedTiles } from "./featured-tiles";
import { RunLeaders } from "./run-leaders";
import { FeatureGrid } from "./feature-grid";
import { Closing } from "./closing";

/**
 * Home — faithful port of app/views/0_Home.py.
 * DataGate initialises the DuckDB-WASM runtime once; each section below
 * fetches its own slice with its own skeleton and error state.
 */
export function HomeView() {
  return (
    <DataGate>
      <div className="container">
        <Hero />
        <Reveal>
          <PlayerSearch />
        </Reveal>
        <Reveal delay={80}>
          <FeaturedTiles />
        </Reveal>
        <Reveal delay={80}>
          <RunLeaders />
        </Reveal>
        <Reveal delay={80}>
          <FeatureGrid />
        </Reveal>
        <Closing />
      </div>
    </DataGate>
  );
}
