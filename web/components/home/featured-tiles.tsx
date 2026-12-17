"use client";

import Link from "next/link";
import type { ComponentType } from "react";
import { ArrowRight, ChartLineUp, Scales, Target } from "@phosphor-icons/react/dist/ssr";
import { getPlayer } from "@/lib/data";
import type { PlayerProfile } from "@/lib/types";
import { fmtDec, fmtInt } from "@/lib/format";
import { SectionHeading } from "../PageHeader";
import { ErrorState, SkeletonLines } from "../States";
import { useData } from "../hooks";

type TileIcon = ComponentType<{
  size?: number;
  weight?: "bold" | "duotone";
  className?: string;
  "aria-hidden"?: true;
}>;

const FEATURED: { id: string; name: string; kind: "batting" | "bowling" | "allrounder"; icon: TileIcon }[] = [
  { id: "ba607b88", name: "Virat Kohli", kind: "batting", icon: ChartLineUp },
  { id: "740742ef", name: "Rohit Sharma", kind: "batting", icon: ChartLineUp },
  { id: "462411b3", name: "Jasprit Bumrah", kind: "bowling", icon: Target },
  { id: "5f547c8b", name: "Rashid Khan", kind: "allrounder", icon: Scales },
];

type Stat = { label: string; value: string };

/** Featured profiles — four tiles, batting or bowling stats per player kind. */
export function FeaturedTiles() {
  const { data, loading, error, reload } = useData(
    () => Promise.all(FEATURED.map((spec) => getPlayer(spec.id))),
    [],
  );

  return (
    <section className="section" aria-labelledby="featured-title">
      <div id="featured-title">
        <SectionHeading
          title="Featured profiles"
          hint="Four careers that show what the database can answer"
          as="h2"
        />
      </div>
      {error ? (
        <ErrorState title="Featured profiles could not load" message={error} onRetry={reload} />
      ) : null}
      <div className="grid grid-4">
        {FEATURED.map((spec, index) => (
          <FeaturedTile
            key={spec.id}
            spec={spec}
            profile={data?.[index] ?? null}
            loading={loading}
          />
        ))}
      </div>
    </section>
  );
}

function FeaturedTile({
  spec,
  profile,
  loading,
}: {
  spec: (typeof FEATURED)[number];
  profile: PlayerProfile | null;
  loading: boolean;
}) {
  const Icon = spec.icon;
  const batting = spec.kind !== "bowling";

  const stats: Stat[] = batting
    ? [
        { label: "Runs", value: fmtInt(profile?.runs) },
        { label: "Strike rate", value: fmtDec(profile?.strike_rate) },
        { label: "Fifties", value: fmtInt(profile?.fifties) },
      ]
    : [
        { label: "Wickets", value: fmtInt(profile?.wickets) },
        { label: "Economy", value: fmtDec(profile?.economy, 2) },
        { label: "Best", value: profile?.best_bowling ?? "—" },
      ];

  const meta =
    [profile?.country, profile?.team].filter(Boolean).join(" · ") || "All T20s · Cricsheet";

  return (
    <Link
      href={`/player?player=${spec.id}`}
      className="feature-tile"
      style={{ display: "flex", flexDirection: "column", gap: 16 }}
    >
      <div className="feature-icon" aria-hidden>
        <Icon size={22} weight="duotone" />
      </div>
      <div className="stack-4">
        <span className="title-4">{spec.name}</span>
        <span className="caption-3 muted">{meta}</span>
      </div>
      {loading ? (
        <SkeletonLines n={2} />
      ) : (
        <div className="stack-4" style={{ marginTop: "auto" }}>
          {stats.map((stat) => (
            <div className="spread" key={stat.label}>
              <span className="caption-3 muted">{stat.label}</span>
              <span className="num body-4">{stat.value}</span>
            </div>
          ))}
        </div>
      )}
      <span className="caption-3 accent row-4" style={{ alignItems: "center" }}>
        Open profile
        <ArrowRight size={12} weight="bold" aria-hidden />
      </span>
    </Link>
  );
}
