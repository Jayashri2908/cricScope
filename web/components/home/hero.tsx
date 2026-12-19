"use client";

import { Chip } from "../Badge";
import { LinkButton } from "../Button";
import { KpiGrid } from "../Kpi";
import { Skeleton } from "../States";
import { useData } from "../hooks";
import { FORMATS } from "@/lib/constants";
import { dataStatus } from "@/lib/data";
import { fmtCompact, fmtInt } from "@/lib/format";
import { SpotlightCard } from "./spotlight-card";

const HERO_CHIPS = [
  "Deep Field · dark analytics",
  "Cricsheet ball-by-ball",
  "DuckDB marts",
  "Power BI companion",
];

/** Hero copy + spotlight panel + live coverage stats. */
export function Hero() {
  return (
    <section className="section-tight" aria-labelledby="home-title">
      <div className="hero">
        <header className="hero-copy">
          <div>
            <span className="eyebrow">All T20s · T20Is · Five franchise leagues</span>
          </div>
          <h1 className="heading-1" id="home-title">
            Every innings.
            <br />
            <span className="grad-text">Every phase.</span>
            <br />
            One profile.
          </h1>
          <p className="body-3 muted">
            A player-first analytics workspace for T20 cricket. Explore career numbers,
            phase-by-phase intent, dismissal patterns, recent form and leaderboards — then dive
            into a match scorecard, compare players or open a team profile.
          </p>
          <div className="row-wrap">
            {HERO_CHIPS.map((chip) => (
              <Chip key={chip} tone="neutral">
                {chip}
              </Chip>
            ))}
          </div>
          <div className="hero-actions">
            <LinkButton href="/player?player=ba607b88" variant="primary" size="lg">
              Explore Virat Kohli
            </LinkButton>
            <LinkButton href="/leaderboards" variant="secondary" size="lg">
              View leaderboards
            </LinkButton>
            <LinkButton href="/compare" variant="secondary" size="lg">
              Compare players
            </LinkButton>
            <LinkButton href="/scorecard" variant="secondary" size="lg">
              Match centre
            </LinkButton>
          </div>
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
      <div className="kpi-strip" style={{ marginTop: 32 }} aria-busy="true">
        {[0, 1, 2, 3].map((i) => (
          <div className="kpi" key={i}>
            <Skeleton className="skeleton-text" style={{ width: "56%" }} />
            <Skeleton style={{ height: 24, width: "40%" }} />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div style={{ marginTop: 32 }}>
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
