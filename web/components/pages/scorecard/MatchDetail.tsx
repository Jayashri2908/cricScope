"use client";

import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { Crown, ShieldStar } from "@phosphor-icons/react";
import { Badge } from "@/components/Badge";
import { KpiGrid } from "@/components/Kpi";
import { Panel } from "@/components/Panel";
import { SegmentedControl } from "@/components/SegmentedControl";
import { EmptyState } from "@/components/States";
import { LEAGUE_LABELS } from "@/lib/constants";
import { toInt } from "@/lib/data";
import { fmtInt } from "@/lib/format";
import { teamAccent } from "@/lib/team-colors";
import type { InningsRow, MatchDetail } from "@/lib/types";
import { InningsBlock } from "./InningsBlock";
import { date10, resultText, str } from "./helpers";
import styles from "./scorecard.module.css";

function inningsLabel(innings: InningsRow): string {
  const team = str(innings.batting_team);
  const runs = typeof innings.runs === "number" ? `${fmtInt(innings.runs)}/${fmtInt(toInt(innings.wickets))}` : "—";
  return `${team} ${runs}`;
}

function TeamScoreRow({
  team,
  runs,
  wickets,
  overs,
  winner,
}: {
  team: string;
  runs: number | null;
  wickets: number | null;
  overs: number | null;
  winner: boolean;
}) {
  const accent = teamAccent(team);
  const score = runs === null ? "—" : `${fmtInt(runs)}/${fmtInt(wickets ?? 0)}`;
  return (
    <div
      className={winner ? `${styles.scoreTeam} ${styles.scoreTeamWin}` : styles.scoreTeam}
      style={{ "--team": accent.color, "--team-rgb": accent.rgb } as CSSProperties}
    >
      <span className={styles.scoreBar} aria-hidden="true" />
      <span className={styles.scoreTeamName}>
        {team}
        {winner ? (
          <span className={styles.scoreWinner} title="Winner">
            <Crown size={13} weight="fill" aria-hidden />
            <span className="sr-only">Winner</span>
          </span>
        ) : null}
      </span>
      <span className={styles.scoreTeamValue}>
        <strong className={`num ${styles.scoreTeamRuns}`}>{score}</strong>
        <span className={`num ${styles.scoreTeamOvers}`}>
          {overs === null ? "" : `${overs} ov`}
        </span>
      </span>
    </div>
  );
}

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
  const [activeNumber, setActiveNumber] = useState<number | null>(null);
  useEffect(() => {
    setActiveNumber(null);
  }, [match.match_id]);
  const active =
    innings.find((row) => row.innings_number === activeNumber) ?? innings[0] ?? null;

  return (
    <div className={styles.detailStack}>
      <Panel as="header" tone="focal" className={styles.scoreHero} aria-label="Match scoreboard">
        <div className={styles.scoreHeroTop}>
          <div className={styles.scoreMeta}>
            <p className={styles.scoreKicker}>
              {stage} · {date10(match.match_date)}
            </p>
            <h2 className={styles.scoreTitle}>
              {match.team1} <span className="grad-text">vs</span> {match.team2}
            </h2>
            {subtitle ? <p className={styles.scoreVenue}>{subtitle}</p> : null}
          </div>
          <div className={styles.scoreBadges}>
            <Badge tone={resultTone}>{resultText(match)}</Badge>
            {leagueLabel ? <Badge tone="cyan">{leagueLabel}</Badge> : null}
            {match.super_over ? <Badge tone="pink">Super Over</Badge> : null}
            <Badge tone="neutral">
              Toss: {match.toss_winner || "—"} ({match.toss_decision || "—"})
            </Badge>
          </div>
        </div>
        <div className={styles.scoreboard}>
          <TeamScoreRow
            team={match.team1}
            runs={match.team1_runs}
            wickets={match.team1_wickets}
            overs={match.team1_overs}
            winner={!!match.winner && match.winner === match.team1}
          />
          <TeamScoreRow
            team={match.team2}
            runs={match.team2_runs}
            wickets={match.team2_wickets}
            overs={match.team2_overs}
            winner={!!match.winner && match.winner === match.team2}
          />
        </div>
      </Panel>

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

      {innings.length > 0 && active ? (
        <div className="stack-16">
          {innings.length > 1 ? (
            <div className={styles.inningsSwitch} role="group" aria-label="Choose an innings">
              <SegmentedControl
                value={String(active.innings_number)}
                onChange={(value) => setActiveNumber(Number(value))}
                options={innings.map((row) => ({
                  value: String(row.innings_number),
                  label: inningsLabel(row),
                }))}
                ariaLabel="Innings"
              />
            </div>
          ) : null}
          <InningsBlock key={active.innings_number} innings={active} match={match} />
        </div>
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
    <div className={styles.detailStack} aria-hidden="true">
      <div className={`panel panel-focal ${styles.scoreHero}`}>
        <div className={styles.scoreHeroTop}>
          <div className="stack-8">
            <span className="skeleton skeleton-text" style={{ width: 180 }} />
            <span className="skeleton" style={{ height: 34, width: "72%" }} />
            <span className="skeleton skeleton-text" style={{ width: "46%" }} />
          </div>
          <span className="skeleton" style={{ height: 26, width: 220, borderRadius: 999 }} />
        </div>
        <div className={styles.scoreboard}>
          {[0, 1].map((index) => (
            <div className={styles.scoreTeam} key={index}>
              <span className={styles.scoreBar} style={{ background: "var(--surface-3)" }} />
              <span className="skeleton skeleton-text" style={{ width: 140, height: 16 }} />
              <span className="skeleton" style={{ width: 136, height: 26 }} />
            </div>
          ))}
        </div>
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
      <div className={styles.inningsSwitch}>
        <span className="skeleton" style={{ height: 36, width: 320, borderRadius: 10 }} />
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
