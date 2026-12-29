"use client";

import {
  ChartBar,
  Coins,
  ListNumbers,
  PersonSimpleRun,
  Trophy,
} from "@phosphor-icons/react";
import { useState } from "react";
import Link from "next/link";
import { LinkButton } from "@/components/Button";
import { Badge } from "@/components/Badge";
import { DataTable, type Column } from "@/components/DataTable";
import { Panel } from "@/components/Panel";
import { Select } from "@/components/Select";
import { EmptyState } from "@/components/States";
import { fmtDec, fmtInt } from "@/lib/format";
import type {
  StandingRow,
  TournamentDetail,
  TournamentMatchRow,
  VenueRow,
} from "@/lib/types";
import { PhaseChart, RankList, type RankItem } from "./charts";
import { date10, str, tournamentResultText } from "./helpers";
import styles from "./tournament.module.css";

export function OverviewPanel({ detail }: { detail: TournamentDetail }) {
  const batterItems: RankItem[] = detail.top_batters.slice(0, 8).map((row) => ({
    label: row.player_name,
    value: row.runs,
    display: fmtInt(row.runs),
  }));
  const bowlerItems: RankItem[] = detail.top_bowlers.slice(0, 8).map((row) => ({
    label: row.player_name,
    value: row.wickets,
    display: fmtInt(row.wickets),
  }));

  const highTotal = detail.high_total;
  const hasHighTotal = "runs" in highTotal && typeof highTotal.runs === "number";

  return (
    <div className="stack-24">
      <div className="grid grid-2">
        <Panel title="Leading run scorers" hint="Tournament runs · top eight">
          <RankList
            items={batterItems}
            fill="var(--cyan)"
            emptyTitle="No batting leaders"
            emptyMessage="Batting data for this tournament has not been imported yet."
          />
        </Panel>
        <Panel title="Leading wicket takers" hint="Tournament wickets · top eight">
          <RankList
            items={bowlerItems}
            fill="var(--lime)"
            emptyTitle="No bowling leaders"
            emptyMessage="Bowling data for this tournament has not been imported yet."
          />
        </Panel>
      </div>

      <Panel title="Scoring by phase" hint="Runs per over, wickets, boundary and dot ball rates">
        <PhaseChart phases={detail.phases} />
      </Panel>

      <div className="grid grid-3">
        <div className="feature-tile">
          <div className="feature-icon">
            <Trophy size={20} weight="duotone" />
          </div>
          <h3 className="title-4">
            Highest total ·{" "}
            {hasHighTotal
              ? `${fmtInt(highTotal.runs)}/${fmtInt(highTotal.wickets)}`
              : "—"}
          </h3>
          <p className="caption-2 muted">
            {hasHighTotal
              ? `${highTotal.batting_team} vs ${
                  highTotal.batting_team === highTotal.team1 ? highTotal.team2 : highTotal.team1
                } on ${date10(highTotal.match_date)}.`
              : "No totals have been recorded for this tournament yet."}
          </p>
        </div>
        <div className="feature-tile">
          <div className="feature-icon">
            <PersonSimpleRun size={20} weight="duotone" />
          </div>
          <h3 className="title-4">Chasing wins {fmtDec(detail.chase_pct, 1)}%</h3>
          <p className="caption-2 muted">
            {fmtInt(detail.chase_wins)} of {fmtInt(detail.decided)} decided matches were won by the
            side batting second.
          </p>
        </div>
        <div className="feature-tile">
          <div className="feature-icon">
            <Coins size={20} weight="duotone" />
          </div>
          <h3 className="title-4">Toss winner wins {fmtDec(detail.toss_pct, 1)}%</h3>
          <p className="caption-2 muted">
            {fmtInt(detail.toss_wins)} toss winners converted the advantage into a win.
          </p>
        </div>
      </div>
    </div>
  );
}

type StandingWithRank = StandingRow & { rank: number };

const standingsColumns: Column<StandingWithRank>[] = [
  {
    key: "rank",
    header: "#",
    align: "right",
    render: (row) => <span className="num">{row.rank}</span>,
  },
  {
    key: "team",
    header: "Team",
    render: (row) => <strong>{row.team}</strong>,
  },
  { key: "matches", header: "M", align: "right", render: (row) => <span className="num">{fmtInt(row.matches)}</span> },
  { key: "wins", header: "W", align: "right", render: (row) => <span className="num">{fmtInt(row.wins)}</span> },
  { key: "losses", header: "L", align: "right", render: (row) => <span className="num">{fmtInt(row.losses)}</span> },
  { key: "ties", header: "T", align: "right", render: (row) => <span className="num">{fmtInt(row.ties)}</span> },
  { key: "noResults", header: "NR", align: "right", render: (row) => <span className="num">{fmtInt(row.no_results)}</span> },
  {
    key: "winPct",
    header: "Win %",
    align: "right",
    render: (row) => <strong className="num">{fmtDec(row.win_pct, 1)}%</strong>,
  },
];

export function TeamsPanel({ detail }: { detail: TournamentDetail }) {
  const winRateItems: RankItem[] = detail.standings.slice(0, 10).map((row) => ({
    label: row.team,
    value: row.win_pct,
    display: `${fmtDec(row.win_pct, 1)}%`,
  }));

  return (
    <div className="grid grid-2">
      <Panel title="Win rate by team" hint="Top ten · share of decided matches won">
        <RankList
          items={winRateItems}
          fill="var(--cyan)"
          emptyTitle="No standings"
          emptyMessage="Team records for this tournament have not been imported yet."
        />
      </Panel>
      <Panel title="Standings" hint="Cricsheet covered matches">
        <DataTable
          columns={standingsColumns}
          rows={detail.standings.map((row, index) => ({ ...row, rank: index + 1 }))}
          rowKey={(row) => row.team}
          ariaLabel="Tournament standings"
          compact
          emptyTitle="No standings"
          emptyMessage="Team records for this tournament have not been imported yet."
        />
        <p className="caption-3 faint">
          Win % is calculated on decided matches; ties count as decided, no results are excluded
          from the denominator.
        </p>
      </Panel>
    </div>
  );
}

export function VenuesPanel({ detail }: { detail: TournamentDetail }) {
  const venueItems: RankItem[] = detail.venues
    .filter((venue) => venue.avg_first !== null)
    .slice(0, 10)
    .map((venue) => ({
      label: venue.venue.length > 34 ? `${venue.venue.slice(0, 33)}…` : venue.venue,
      value: venue.avg_first ?? 0,
      display: fmtDec(venue.avg_first, 1),
    }));

  return (
    <div className="stack-24">
      <Panel title="Average first-innings score" hint="Venues hosting three or more covered matches">
        {detail.venues.length === 0 ? (
          <EmptyState
            title="No venues qualify yet"
            message="Venue behaviour is shown once a ground has hosted three or more covered matches."
            icon={<ChartBar size={28} />}
          />
        ) : (
          <RankList
            items={venueItems}
            fill="var(--cyan)"
            emptyTitle="No venue scoring data"
            emptyMessage="First-innings averages are not available for these venues yet."
          />
        )}
      </Panel>
      <Panel title="Venue profile" hint="Scoring and chase behaviour">
        <DataTable
          columns={venueColumns}
          rows={detail.venues}
          rowKey={(row) => row.venue}
          ariaLabel="Venue profile"
          compact
          emptyTitle="No venues qualify yet"
          emptyMessage="Venue behaviour is shown once a ground has hosted three or more covered matches."
        />
      </Panel>
    </div>
  );
}

const venueColumns: Column<VenueRow>[] = [
  {
    key: "venue",
    header: "Venue",
    render: (row) => <strong>{row.venue}</strong>,
  },
  { key: "matches", header: "M", align: "right", render: (row) => <span className="num">{fmtInt(row.matches)}</span> },
  {
    key: "avgFirst",
    header: "Avg 1st",
    align: "right",
    render: (row) => <span className="num">{fmtDec(row.avg_first, 1)}</span>,
  },
  {
    key: "avgInnings",
    header: "Avg inns",
    align: "right",
    render: (row) => <span className="num">{fmtDec(row.avg_innings, 1)}</span>,
  },
  {
    key: "chasePct",
    header: "Chase %",
    align: "right",
    render: (row) => (
      <span className="num">
        {row.chase_pct === null ? "—" : `${fmtDec(row.chase_pct, 1)}%`}
      </span>
    ),
  },
];

const matchColumns: Column<TournamentMatchRow>[] = [
  {
    key: "date",
    header: "Date",
    render: (row) => <span className="num">{date10(row.match_date)}</span>,
  },
  {
    key: "match",
    header: "Match",
    render: (row) => (
      <strong>
        {row.team1} vs {row.team2}
      </strong>
    ),
  },
  {
    key: "score",
    header: "Score",
    align: "right",
    render: (row) => (
      <span className="num">
        {fmtInt(row.team1_runs)}/{fmtInt(row.team1_wickets)} · {fmtInt(row.team2_runs)}/
        {fmtInt(row.team2_wickets)}
      </span>
    ),
  },
  {
    key: "result",
    header: "Result",
    render: (row) => tournamentResultText(row),
  },
  {
    key: "venue",
    header: "Venue",
    render: (row) => <span className="caption-2 muted">{str(row.venue) || str(row.city) || "—"}</span>,
  },
];

export function MatchesPanel({ detail }: { detail: TournamentDetail }) {
  const [pickedId, setPickedId] = useState("");
  const matches = detail.matches_list;
  const effectiveId = matches.some((match) => match.match_id === pickedId)
    ? pickedId
    : matches[0]?.match_id ?? "";

  return (
    <div className="stack-24">
      <Panel title="Open a match" hint="Jump to the full ball by ball scorecard">
        {matches.length === 0 ? (
          <EmptyState
            title="No covered matches"
            message="Ball by ball coverage for this tournament has not been imported yet."
            icon={<ListNumbers size={28} />}
          />
        ) : (
          <div className={styles.matchPicker}>
            <Select
              label="Match"
              id="tournament-match"
              value={effectiveId}
              onChange={setPickedId}
              options={matches.map((match) => ({
                value: match.match_id,
                label: `${date10(match.match_date)} · ${match.team1} vs ${match.team2}`,
              }))}
            />
            <LinkButton
              href={`/scorecard?match=${encodeURIComponent(effectiveId)}`}
              variant="primary"
            >
              Open full scorecard
            </LinkButton>
          </div>
        )}
      </Panel>

      <Panel title="Match timeline" hint="Every covered match · newest first · open any card">
        {matches.length === 0 ? (
          <EmptyState
            title="No covered matches"
            message="Ball by ball coverage for this tournament has not been imported yet."
            icon={<ListNumbers size={28} />}
          />
        ) : (
          <ol className={styles.timeline} aria-label="Tournament match timeline">
            {matches.map((row) => (
              <li key={row.match_id}>
                <Link
                  href={`/scorecard?match=${encodeURIComponent(row.match_id)}`}
                  className={styles.timelineCard}
                  aria-label={`${date10(row.match_date)}: ${row.team1} vs ${row.team2}, ${tournamentResultText(row)}`}
                >
                  <span className={styles.timelineTop}>
                    <span className={`num ${styles.timelineDate}`}>{date10(row.match_date)}</span>
                    {row.super_over ? <Badge tone="pink">Super Over</Badge> : null}
                  </span>
                  <span className={styles.timelineTeams}>
                    <span
                      className={
                        row.winner === row.team1
                          ? `${styles.timelineTeam} ${styles.timelineTeamWin}`
                          : styles.timelineTeam
                      }
                    >
                      <span className={styles.timelineTeamName}>{row.team1}</span>
                      <span className={`num ${styles.timelineScore}`}>
                        {fmtInt(row.team1_runs)}/{fmtInt(row.team1_wickets)}
                      </span>
                    </span>
                    <span
                      className={
                        row.winner === row.team2
                          ? `${styles.timelineTeam} ${styles.timelineTeamWin}`
                          : styles.timelineTeam
                      }
                    >
                      <span className={styles.timelineTeamName}>{row.team2}</span>
                      <span className={`num ${styles.timelineScore}`}>
                        {fmtInt(row.team2_runs)}/{fmtInt(row.team2_wickets)}
                      </span>
                    </span>
                  </span>
                  <span
                    className={
                      row.winner
                        ? `${styles.timelineResult} ${styles.timelineResultWin}`
                        : styles.timelineResult
                    }
                  >
                    {tournamentResultText(row)}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </Panel>

      <Panel title="All matches" hint="Newest first">
        <DataTable
          columns={matchColumns}
          rows={matches}
          rowKey={(row) => row.match_id}
          ariaLabel="All covered matches in this tournament"
          emptyTitle="No covered matches"
          emptyMessage="Ball by ball coverage for this tournament has not been imported yet."
        />
        <p className="caption-3 faint">
          Cricsheet covered matches only; totals can differ from official tournament figures.
        </p>
      </Panel>
    </div>
  );
}

export function PowerBiPanel() {
  const embedUrl = process.env.NEXT_PUBLIC_PBI_EMBED_URL;

  if (embedUrl) {
    return (
      <Panel title="Power BI tournament report" hint="Published report, embedded live">
        <div className={styles.pbiFrame}>
          <iframe
            src={embedUrl}
            title="Power BI tournament report"
            loading="lazy"
            allowFullScreen
          />
        </div>
        <p className="caption-3 faint">Published Power BI report embedded from the configured embed URL.</p>
      </Panel>
    );
  }

  return (
    <div className="stack-16">
      <Panel title="Power BI companion" hint="Native fallback is active">
        <div className="stack-8">
          <p className="body-3 muted">
            This tab is the native CricScope tournament report, rebuilt from the same DuckDB star
            schema that powers every other view. It runs entirely in the browser, with no tenant,
            licence or publish step required.
          </p>
          <p className="body-3 muted">
            The companion Power BI report and its semantic model are documented in the powerbi
            folder. Set NEXT_PUBLIC_PBI_EMBED_URL to embed a published report here instead.
          </p>
        </div>
      </Panel>
      <Panel title="Shared model" hint="One data layer, two frontends">
        <div>
          <div className="def-row">
            <span className="caption-3 muted">Facts</span>
            <span className="caption-2">
              fact_match, fact_innings, fact_delivery, fact_batting_innings,
              fact_bowling_innings, fact_wicket, fact_player_match
            </span>
          </div>
          <div className="def-row">
            <span className="caption-3 muted">Dimensions</span>
            <span className="caption-2">
              dim_player, dim_team, dim_venue, dim_date, dim_league, dim_season, dim_phase
            </span>
          </div>
          <div className="def-row">
            <span className="caption-3 muted">Views</span>
            <span className="caption-2">
              v_match_summary, v_team_summary, v_player_career, v_leaderboard_batting,
              v_leaderboard_bowling
            </span>
          </div>
          <div className="def-row">
            <span className="caption-3 muted">Marts</span>
            <span className="caption-2">29 Parquet exports in powerbi/marts</span>
          </div>
        </div>
      </Panel>
    </div>
  );
}
