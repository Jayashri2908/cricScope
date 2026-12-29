"use client";

import Link from "next/link";
import type { ComponentType } from "react";
import {
  ArrowUpRight,
  ChartBar,
  ClipboardText,
  Info,
  Scales,
  UserFocus,
} from "@phosphor-icons/react/dist/ssr";
import { CRICSHEET_URL } from "./constants";
import { KpiGrid } from "../Kpi";
import { PageHeader, SectionHeading } from "../PageHeader";
import { Panel } from "../Panel";
import { DataTable } from "../DataTable";
import { DataGate } from "../DataGate";
import { Skeleton } from "../States";
import { useData } from "../hooks";
import { FORMATS } from "@/lib/constants";
import { dataStatus } from "@/lib/data";
import { fmtCompact, fmtInt } from "@/lib/format";

type TileIcon = ComponentType<{
  size?: number;
  weight?: "bold" | "duotone";
  className?: string;
  "aria-hidden"?: true;
}>;

const COVERS: { title: string; description: string; href: string; icon: TileIcon }[] = [
  {
    title: "Player profiles",
    description:
      "Career totals, format splits, phase strike rates and economy, dismissal mix, recent form and a full innings log.",
    href: "/player",
    icon: UserFocus,
  },
  {
    title: "Comparisons",
    description:
      "Up to three players side by side on a group-indexed radar and a head-to-head table, with format switching.",
    href: "/compare",
    icon: Scales,
  },
  {
    title: "Match centre",
    description:
      "Both innings, batting and bowling cards, fall of wickets, partnerships and the match result.",
    href: "/scorecard",
    icon: ClipboardText,
  },
  {
    title: "Teams and leaderboards",
    description:
      "Career leaderboards, team records, top performers and recent results across the covered competitions.",
    href: "/leaderboards",
    icon: ChartBar,
  },
];

const CAVEATS = [
  "Totals reflect what Cricsheet covers, not official records.",
  "Cricsheet withholds some matches, including some men's T20Is and part of the 2024 World Cup.",
  "Afghanistan players are absent from the 2024 World Cup sample.",
  "2026 World Cup published leaders are present and reconcile with the data.",
  "Identities follow Cricsheet IDs. Duplicate names resolve to the highest-volume identity.",
  "League and international totals combine only under All T20s.",
  "Live scores are separate: matches in progress come from CricketData.org and never feed career totals.",
];

type MetricRow = { metric: string; definition: string };

const METRICS: MetricRow[] = [
  { metric: "Runs", definition: "Batter runs, excluding extras." },
  { metric: "Batting average", definition: "Runs / dismissals." },
  { metric: "Strike rate", definition: "Runs / balls faced × 100." },
  { metric: "Wickets", definition: "Bowler-credited wickets; run-outs excluded." },
  { metric: "Economy", definition: "Runs conceded / legal balls × 6." },
  { metric: "Bowling average", definition: "Runs conceded / wickets." },
  { metric: "Bowling strike rate", definition: "Legal balls / wickets." },
  {
    metric: "Phase",
    definition: "Powerplay 1–6, Middle 7–15, Death 16–20. Super Overs are excluded.",
  },
  { metric: "High score", definition: "Best innings; the not-out marker is preserved." },
];

const STACK = [
  { label: "Pipeline", text: "Python 3.13 with requests, pandas and PyArrow." },
  { label: "Storage", text: "DuckDB star schema, with Parquet marts for the Power BI companion." },
  {
    label: "Web app",
    text: "Next.js App Router, React 19, Recharts and DuckDB-WASM in the browser, plus one cached proxy route for live scores.",
  },
  { label: "Tests", text: "19 parser checks and 35 aggregate checks pass before data ships." },
];

const metricColumns = [
  { key: "metric", header: "Metric", width: "200px" },
  { key: "definition", header: "Definition" },
];

/** About / Data page. */
export function AboutView() {
  return (
    <DataGate>
      <div className="container">
        <div className="section-tight">
          <PageHeader
            eyebrow="About · methodology and coverage"
            gradient={false}
            title={
              <>
                Built on <span className="grad-text">ball-by-ball data.</span>
              </>
            }
            subtitle="CricScope is a portfolio project that turns the Cricsheet delivery record into player, team and match analysis across all men's T20 internationals and five franchise leagues."
          />
          <AboutStats />
        </div>

        <section className="section section-tight" aria-labelledby="covers-title">
          <div id="covers-title">
            <SectionHeading
              title="What the app covers"
              hint="Four connected views of the same ball-by-ball record"
              as="h2"
            />
          </div>
          <div className="grid grid-4">
            {COVERS.map((item) => {
              const Icon = item.icon;
              return (
                <Link key={item.title} href={item.href} className="feature-tile">
                  <div className="feature-icon" aria-hidden>
                    <Icon size={22} weight="duotone" />
                  </div>
                  <span className="title-4">{item.title}</span>
                  <p className="body-6 muted">{item.description}</p>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="section section-tight" aria-label="Data source and caveats">
          <div className="split-15">
            <Panel title="Data source" hint="Open licence, open JSON">
              <div className="stack-16">
                <p className="body-6 muted">
                  Every number comes from Cricsheet, the open provider of ball-by-ball cricket
                  data. Match JSON and the people register are downloaded, parsed delivery by
                  delivery and loaded into a DuckDB star schema with career, phase and match views.
                </p>
                <div>
                  <a
                    className="quick-link"
                    href={CRICSHEET_URL}
                    target="_blank"
                    rel="noreferrer"
                  >
                    cricsheet.org
                    <ArrowUpRight size={12} weight="bold" aria-hidden />
                  </a>
                </div>
                <p className="body-6 muted">
                  Data provided by Cricsheet. No Cricbuzz, ESPNcricinfo or other site is scraped.
                  The one exception is the live-score strip on Home and Match centre: those
                  scores come from the CricketData.org API through a cached server route and stay
                  separate from career numbers. No copyrighted logos are used. Player avatars are
                  generated initials.
                  Profile heroes show openly licensed Wikimedia Commons portraits (credited
                  beneath the image) where one exists; every other player gets a generated
                  CricScope crest.
                </p>
              </div>
            </Panel>
            <Panel title="Coverage caveats" hint="Read the numbers with these in mind">
              <ul className="stack-8">
                {CAVEATS.map((caveat) => (
                  <li className="body-6 muted" key={caveat}>
                    {caveat}
                  </li>
                ))}
              </ul>
            </Panel>
          </div>
        </section>

        <section className="section section-tight" aria-labelledby="metrics-title">
          <div id="metrics-title">
            <SectionHeading
              title="How the metrics are built"
              hint="Every definition used across the app"
              as="h2"
            />
          </div>
          <DataTable<MetricRow>
            columns={metricColumns}
            rows={METRICS}
            rowKey={(row) => row.metric}
            ariaLabel="Metric definitions"
          />
        </section>

        <section className="section section-tight" aria-labelledby="stack-title">
          <div id="stack-title">
            <SectionHeading title="Stack" hint="What the project runs on" as="h2" />
          </div>
          <div className="grid grid-4">
            {STACK.map((row) => (
              <div className="panel panel-tight stack-4" key={row.label}>
                <span className="title-4">{row.label}</span>
                <span className="body-6 muted">{row.text}</span>
              </div>
            ))}
          </div>
        </section>

        <div className="section-tight">
          <div className="note">
            <Info size={18} weight="duotone" aria-hidden className="note-icon" />
            <span>
              CricScope is an independent portfolio project. It is not affiliated with the ICC,
              BCCI, IPL or Cricsheet, and no commercial site is scraped. Player metadata is curated
              and will keep gaining attribution.
            </span>
          </div>
        </div>
      </div>
    </DataGate>
  );
}

/** Live KPI strip from dataStatus(); skeletons until the fetch lands. */
function AboutStats() {
  const { data, loading } = useData(() => dataStatus(), []);

  if (loading || !data) {
    return (
      <div
        className="kpi-strip"
        style={{ marginTop: 32 }}
        role="status"
        aria-live="polite"
        aria-busy="true"
      >
        <span className="sr-only">Loading coverage statistics…</span>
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
        items={[
          { label: "Matches", value: fmtInt(data.matches), helper: "parsed and validated", accent: "cyan" },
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
