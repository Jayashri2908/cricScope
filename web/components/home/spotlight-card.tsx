"use client";

import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { getPlayer } from "@/lib/data";
import { fmtDec, fmtInt } from "@/lib/format";
import { LinkButton } from "../Button";
import { Panel } from "../Panel";
import { PlayerAvatar } from "../PlayerAvatar";
import { EmptyState, ErrorState, Skeleton, SkeletonLines } from "../States";
import { useData } from "../hooks";

/** Spotlight card for the hero — Virat Kohli, faithful to the Streamlit view. */
export function SpotlightCard() {
  const { data, loading, error, reload } = useData(() => getPlayer("ba607b88"), []);

  return (
    <Panel title="Spotlight · Cricsheet career" hint="Virat Kohli · all T20s">
      {loading ? (
        <div className="stack-16" aria-busy="true">
          <div className="row-8" style={{ alignItems: "center" }}>
            <Skeleton style={{ width: 64, height: 64, borderRadius: 999 }} />
            <div className="stack-8 grow">
              <Skeleton className="skeleton-text" style={{ width: "70%" }} />
              <Skeleton className="skeleton-text" style={{ width: "45%" }} />
            </div>
          </div>
          <Skeleton style={{ height: 32, width: "55%" }} />
          <SkeletonLines n={2} />
        </div>
      ) : error ? (
        <ErrorState title="The spotlight could not load" message={error} onRetry={reload} />
      ) : !data ? (
        <EmptyState
          title="Spotlight unavailable"
          message="This player profile could not be found in the database."
        />
      ) : (
        <div className="stack-16">
          <div className="row-8" style={{ alignItems: "center" }}>
            <PlayerAvatar name={data.name} size="lg" />
            <div className="stack-4">
              <span className="title-3">{data.name}</span>
              <span className="caption-3 muted">
                {[data.country, data.team].filter(Boolean).join(" · ") || "Cricsheet identity"}
              </span>
            </div>
          </div>
          <div className="stack-4">
            <span className="caption-3 muted">Career runs</span>
            <span className="kpi-value" style={{ color: "var(--cyan)" }}>
              {fmtInt(data.runs)}
            </span>
          </div>
          <div className="grid grid-3" style={{ gap: 12 }}>
            <div className="stack-4">
              <span className="caption-3 muted">Strike rate</span>
              <span className="num body-3">{fmtDec(data.strike_rate)}</span>
            </div>
            <div className="stack-4">
              <span className="caption-3 muted">Average</span>
              <span className="num body-3">{fmtDec(data.average)}</span>
            </div>
            <div className="stack-4">
              <span className="caption-3 muted">Hundreds</span>
              <span className="num body-3">{fmtInt(data.hundreds)}</span>
            </div>
          </div>
          <LinkButton href={`/player?player=${data.id}`} variant="secondary" size="sm">
            Open full profile
            <ArrowRight size={14} weight="bold" aria-hidden />
          </LinkButton>
        </div>
      )}
    </Panel>
  );
}
