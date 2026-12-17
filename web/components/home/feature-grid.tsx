"use client";

import Link from "next/link";
import type { ComponentType } from "react";
import {
  ChartBar,
  ClipboardText,
  Gauge,
  Scales,
  Trophy,
  UserFocus,
} from "@phosphor-icons/react/dist/ssr";
import { SectionHeading } from "../PageHeader";

type TileIcon = ComponentType<{
  size?: number;
  weight?: "bold" | "duotone";
  className?: string;
  "aria-hidden"?: true;
}>;

const FEATURES: { title: string; description: string; href: string; icon: TileIcon }[] = [
  {
    title: "Player profiles",
    description:
      "Career, format splits, phase intent, dismissals and recent innings in one shareable view.",
    href: "/player",
    icon: UserFocus,
  },
  {
    title: "Leaderboards",
    description:
      "Runs, averages, strike rates and wickets across T20Is and five franchise leagues, with sample-size thresholds.",
    href: "/leaderboards",
    icon: ChartBar,
  },
  {
    title: "Compare players",
    description:
      "Radar and indexed comparisons for up to three players, with format switching and role-aware stats.",
    href: "/compare",
    icon: Scales,
  },
  {
    title: "Match scorecards",
    description:
      "Both innings, batting and bowling cards, fall of wickets and partnerships for every covered match.",
    href: "/scorecard",
    icon: ClipboardText,
  },
  {
    title: "Phase analysis",
    description:
      "Powerplay, middle and death splits for batting and bowling, not just season totals.",
    href: "/player",
    icon: Gauge,
  },
  {
    title: "Tournament report",
    description:
      "World Cups, IPL, BBL, CPL, SA20 and ILT20 seasons end to end, with standings, venues and every match.",
    href: "/tournament",
    icon: Trophy,
  },
];

/** Six linked feature tiles — descriptions kept from the source view. */
export function FeatureGrid() {
  return (
    <section className="section" aria-labelledby="features-title">
      <div id="features-title">
        <SectionHeading
          title="What you can explore"
          hint="Six connected views of the same ball-by-ball record"
          as="h2"
        />
      </div>
      <div className="grid grid-3">
        {FEATURES.map((feature) => {
          const Icon = feature.icon;
          return (
            <Link key={feature.title} href={feature.href} className="feature-tile">
              <div className="feature-icon" aria-hidden>
                <Icon size={22} weight="duotone" />
              </div>
              <span className="title-4">{feature.title}</span>
              <p className="body-6 muted">{feature.description}</p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
