"use client";

import { ShieldStar } from "@phosphor-icons/react";
import { Badge } from "@/components/Badge";
import { KpiGrid } from "@/components/Kpi";
import { EmptyState } from "@/components/States";
import { LEAGUE_LABELS } from "@/lib/constants";
import type { MatchDetail } from "@/lib/types";
import { InningsBlock } from "./InningsBlock";
import { date10, resultText, scoreline, str } from "./helpers";
import styles from "./scorecard.module.css";

export function MatchDetail({ match }: { match: MatchDetail }) {
  const stage = match.stage || match.competition || "T20";
  const venue = str(match.venue);
  const city = str(match.city);
  const subtitle = venue + (city && !venue.includes(city) ? `, ${city}` : "");
  const leagueLabel = match.league_id ? LEAGUE_LABELS[match.league_id] : undefined;

  const resultTone = match.winner
    ? "lime"
    : str(match.outcome_type).toLowerCase() === "tie"
      ? "amber"
      : "neutral";

  const innings = [...match.innings].sort((a, b) => a.innings_number - b.innings_number);

  return (
    <div className="stack-24">
      <header className="hero">
        <div className="hero-copy">
          <p className="eyebrow">
            {stage} · {date10(match.match_date)}
          </p>
          <div className="stack-8">
            <h1 className="heading-1">
              {match.team1} <span className="grad-text">vs</span> {match.team2}
            </h1>
            {subtitle ? <p className="body-3 muted">{subtitle}</p> : null}
          </div>
          <div className="row-4 row-wrap">
            <Badge tone={resultTone}>{resultText(match)}</Badge>
            <Badge tone="neutral">
              Toss: {match.toss_winner || "—"} ({match.toss_decision || "—"})
            </Badge>
            {leagueLabel ? <Badge tone="cyan">{leagueLabel}</Badge> : null}
            {match.super_over ? <Badge tone="pink">Super Over</Badge> : null}
          </div>
        </div>
        <div className={styles.heroStat}>
          <span className="caption-3 muted">{match.team1}</span>
          <span className={`num ${styles.heroScore}`}>
            {scoreline(match.team1_runs, match.team1_wickets, match.team1_overs)}
          </span>
          <span className="caption-3 muted">
            {match.team2} {scoreline(match.team2_runs, match.team2_wickets, match.team2_overs)}
          </span>
        </div>
      </header>

      <KpiGrid
        items={[
          {
            label: "Player of the match",
            value: match.player_of_match || "—",
            helper: "player of the match",
            accent: "cyan",
          },
          {
            label: "Innings",
            value: String(match.innings.length),
            helper: match.super_over ? "including Super Over" : "regulation",
          },
          {
            label: "Wickets",
            value: String(match.wickets.length),
            helper: match.super_over ? "team wickets, incl. SO" : "team wickets",
          },
          {
            label: "Partnerships",
            value: String(match.partnerships.length),
            helper: match.super_over ? "incl. Super Over" : "pairs used",
            accent: "lime",
          },
        ]}
      />

      {innings.length > 0 ? (
        innings.map((inningsRow) => (
          <InningsBlock key={inningsRow.innings_number} innings={inningsRow} match={match} />
        ))
      ) : (
        <EmptyState
          title="No innings data"
          message="Ball by ball data for this match has not been imported yet."
          icon={<ShieldStar size={28} />}
        />
      )}
    </div>
  );
}

export function MatchDetailSkeleton() {
  return (
    <div className="stack-24" aria-hidden="true">
      <div className="hero">
        <div className="hero-copy stack-16">
          <span className="skeleton skeleton-text" style={{ width: 220 }} />
          <span className="skeleton" style={{ height: 44, width: "78%" }} />
          <span className="skeleton skeleton-text" style={{ width: "52%" }} />
        </div>
        <span className={`skeleton ${styles.heroStat}`} style={{ minHeight: 128 }} />
      </div>
      <div className="kpi-strip">
        {[0, 1, 2, 3].map((index) => (
          <div className="kpi" key={index}>
            <span className="skeleton skeleton-text" style={{ width: "60%" }} />
            <span className="skeleton" style={{ height: 24, width: "40%" }} />
            <span className="skeleton skeleton-text" style={{ width: "70%" }} />
          </div>
        ))}
      </div>
      <div className="panel stack-8">
        <span className="skeleton" style={{ height: 20, width: 180 }} />
        <span className="skeleton skeleton-text" style={{ width: "100%" }} />
        <span className="skeleton skeleton-text" style={{ width: "96%" }} />
        <span className="skeleton skeleton-text" style={{ width: "92%" }} />
        <span className="skeleton skeleton-text" style={{ width: "95%" }} />
      </div>
    </div>
  );
}
