"use client";

import Link from "next/link";
import type { ComponentType } from "react";
import { ArrowUpRight, ChartLineUp, Scales, Target } from "@phosphor-icons/react/dist/ssr";
import { getPlayer } from "@/lib/data";
import type { PlayerProfile } from "@/lib/types";
import { fmtDec, fmtInt } from "@/lib/format";
import { Panel } from "../Panel";
import { ErrorState, Skeleton } from "../States";
import { useData } from "../hooks";
import styles from "./home.module.css";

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

/** Featured profiles — four compact tiles, batting or bowling stats per player kind. */
export function FeaturedTiles() {
  const { data, loading, error, reload } = useData(
    () => Promise.all(FEATURED.map((spec) => getPlayer(spec.id))),
    [],
  );

  return (
    <Panel
      className={styles.featuredPanel}
      title="Featured profiles"
      hint="Four careers across batting, bowling and all-round skills"
    >
      {error ? (
        <ErrorState title="Featured profiles could not load" message={error} onRetry={reload} />
      ) : (
        <div role="status" aria-live="polite" aria-busy={loading || undefined}>
          {loading ? <span className="sr-only">Loading featured profiles…</span> : null}
          <div className={styles.featuredGrid}>
            {FEATURED.map((spec, index) => (
              <FeaturedTile
                key={spec.id}
                spec={spec}
                profile={data?.[index] ?? null}
                loading={loading}
              />
            ))}
          </div>
        </div>
      )}
    </Panel>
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
    <Link href={`/player?player=${spec.id}`} className={styles.featureCard}>
      <span className={styles.featureTop}>
        <span className={`feature-icon ${styles.featureIcon}`} aria-hidden>
          <Icon size={18} weight="duotone" />
        </span>
        <span className={styles.featureIdentity}>
          <span className={styles.featureName}>{spec.name}</span>
          <span className={styles.featureMeta}>{loading ? "All T20s · Cricsheet" : meta}</span>
        </span>
        <ArrowUpRight className={styles.featureArrow} size={14} weight="bold" aria-hidden />
      </span>
      <dl className={styles.featureStats}>
        {stats.map((stat) => (
          <div className={styles.featureStat} key={stat.label}>
            <dt>{stat.label}</dt>
            <dd>
              {loading ? (
                <>
                  <Skeleton className="skeleton-text" style={{ width: "72%", height: 10 }} />
                  <Skeleton className="skeleton-text" style={{ width: "86%", height: 18, marginTop: 3 }} />
                </>
              ) : (
                stat.value
              )}
            </dd>
          </div>
        ))}
      </dl>
    </Link>
  );
}
