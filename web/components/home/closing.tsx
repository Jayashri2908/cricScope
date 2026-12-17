"use client";

import type { ComponentType } from "react";
import { CheckCircle, Database, ShieldCheck } from "@phosphor-icons/react/dist/ssr";
import { LinkButton } from "../Button";
import { TaglineReveal } from "../TaglineReveal";

type StripIcon = ComponentType<{
  size?: number;
  weight?: "bold" | "duotone";
  className?: string;
  style?: React.CSSProperties;
  "aria-hidden"?: true;
}>;

const COVERAGE: { title: string; body: string; icon: StripIcon }[] = [
  {
    title: "Live data in the browser",
    body: "DuckDB-WASM queries the full ball-by-ball database locally. Numbers compute on your machine, with no server round trip.",
    icon: Database,
  },
  {
    title: "Cricsheet ball-by-ball",
    body: "Open JSON for all men's T20 internationals plus the IPL, BBL, CPL, SA20 and ILT20, parsed delivery by delivery.",
    icon: ShieldCheck,
  },
  {
    title: "Validated pipeline",
    body: "19 parser checks and 35 aggregate checks pass before the database ships with the app.",
    icon: CheckCircle,
  },
];

/** Closing moment: word-by-word tagline reveal, final CTAs, coverage strip. */
export function Closing() {
  return (
    <section className="section" aria-label="Closing">
      <div className="stack-24" style={{ alignItems: "center" }}>
        <TaglineReveal lines={["Every innings. Every phase.", "One profile."]} />
        <div className="hero-actions" style={{ justifyContent: "center" }}>
          <LinkButton href="/player" variant="primary" size="lg">
            Explore player profiles
          </LinkButton>
          <LinkButton href="/about" variant="secondary" size="lg">
            About the data
          </LinkButton>
        </div>
        <div className="grid grid-3" style={{ width: "100%" }}>
          {COVERAGE.map((item) => {
            const Icon = item.icon;
            return (
              <div className="panel-tight stack-8" key={item.title}>
                <div className="row-8" style={{ alignItems: "center" }}>
                  <Icon size={18} weight="duotone" aria-hidden style={{ color: "var(--cyan)" }} />
                  <span className="title-5">{item.title}</span>
                </div>
                <p className="body-6 muted">{item.body}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
