"use client";

import { Shield, Warning } from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Badge } from "@/components/Badge";
import { KpiGrid } from "@/components/Kpi";
import { Panel } from "@/components/Panel";
import { Select, type SelectOption } from "@/components/Select";
import { Tabs, tabId, tabPanelId } from "@/components/Tabs";
import { EmptyState, ErrorState, SkeletonLines } from "@/components/States";
import { useData } from "@/components/hooks";
import { fmtDec, fmtInt, initials } from "@/lib/format";
import { teamAccent } from "@/lib/team-colors";
import { getTeam, listTeams } from "@/lib/data";
import {
  RecentResultsPanel,
  RunScorersPanel,
  WicketTakersPanel,
} from "./TeamPanels";
import styles from "./teams.module.css";

type TabId = "batting" | "bowling" | "recent";

const TABS: { id: TabId; label: string }[] = [
  { id: "batting", label: "Top run scorers" },
  { id: "bowling", label: "Top wicket takers" },
  { id: "recent", label: "Recent results" },
];
const TEAM_TABS_ID = "team-sections";

export function TeamsView() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [tab, setTab] = useState<TabId>("batting");

  const loadTeams = useCallback(() => listTeams(), []);
  const teams = useData(loadTeams, []);

  const teamsData = useMemo(() => teams.data ?? [], [teams.data]);
  const teamParam = searchParams.get("team");
  const requested = useMemo(() => {
    if (!teamParam) return null;
    const byId = teamsData.find((team) => team.team_id === teamParam);
    if (byId) return byId.team_id;
    const byName = teamsData.find(
      (team) => team.team.toLowerCase() === teamParam.toLowerCase()
    );
    return byName?.team_id ?? null;
  }, [teamParam, teamsData]);
  const teamId = requested ?? teamsData[0]?.team_id ?? "";

  const loadTeam = useCallback(
    () => (teamId ? getTeam(teamId) : Promise.resolve(null)),
    [teamId],
  );
  const team = useData(loadTeam, [teamId]);

  const setTeamParam = (id: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (id) params.set("team", id);
    else params.delete("team");
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const teamOptions: SelectOption[] = teamsData.map((row) => ({
    value: row.team_id,
    label: row.team,
  }));

  return (
    <div className="section">
      <div className="container stack-24">
        <header className="hero-copy">
          <p className="eyebrow">Teams · records and leaders</p>
          <div className="stack-8">
            <h1 className="heading-1">
              The sides behind <span className="grad-text">the players.</span>
            </h1>
            <p className="body-3 muted" style={{ maxWidth: 680 }}>
              Team records across all covered T20 internationals and five franchise leagues, with
              the leading run scorers, wicket takers and recent results for every side.
            </p>
          </div>
        </header>

        {teams.error ? (
          <ErrorState title="Teams could not be loaded" message={teams.error} onRetry={teams.reload} />
        ) : teams.loading && !teams.data ? (
          <div role="status" aria-live="polite" aria-busy="true">
            <span className="sr-only">Loading teams…</span>
            <SkeletonLines n={4} />
          </div>
        ) : teamsData.length === 0 ? (
          <EmptyState
            title="No team data"
            message="Team data is not available in this checkout."
            icon={<Shield size={28} />}
          />
        ) : (
          <>
            <Select
              label="Team"
              id="teams-team"
              value={teamId}
              onChange={setTeamParam}
              options={teamOptions}
            />

            {team.error ? (
              <ErrorState
                title="That team could not be loaded"
                message={team.error}
                onRetry={team.reload}
              />
            ) : team.loading && !team.data ? (
              <div role="status" aria-live="polite" aria-busy="true">
                <span className="sr-only">Loading team record…</span>
                <TeamSkeleton />
              </div>
            ) : team.data ? (
              <TeamProfile team={team.data} tab={tab} onTab={setTab} />
            ) : (
              <div className="note" role="alert">
                <Warning className="note-icon" size={20} weight="duotone" />
                <span>That team could not be loaded.</span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function TeamProfile({
  team,
  tab,
  onTab,
}: {
  team: NonNullable<Awaited<ReturnType<typeof getTeam>>>;
  tab: TabId;
  onTab: (tab: TabId) => void;
}) {
  const accent = teamAccent(team.team);
  const total = Math.max(team.matches, 1);
  const segments = [
    { key: "win", label: "Wins", value: team.wins },
    { key: "loss", label: "Losses", value: team.losses },
    { key: "tie", label: "Ties", value: team.ties },
    { key: "nr", label: "No result", value: team.no_results },
  ];

  return (
    <div className="stack-24">
      <Panel
        as="header"
        tone="focal"
        className={styles.teamHero}
        aria-label={`${team.team} identity`}
        style={{ "--team": accent.color, "--team-rgb": accent.rgb } as CSSProperties}
      >
        <div className={styles.teamIdentity}>
          <span className={styles.teamCrest} aria-hidden="true">
            {initials(team.team)}
          </span>
          <div className="stack-8">
            <p className="eyebrow">Team profile · all T20s</p>
            <h2 className={styles.teamName}>{team.team}</h2>
            <p className={styles.teamMeta}>
              Cricsheet covered matches across men&apos;s T20Is and five franchise leagues
            </p>
            <div className="row-4 row-wrap">
              <Badge tone="lime">{fmtInt(team.matches)} matches</Badge>
              <Badge tone="neutral">{fmtInt(team.wins)} wins</Badge>
              <Badge tone="neutral">{fmtDec(team.win_percentage, 1)}% win rate</Badge>
            </div>
          </div>
        </div>

        <div className={styles.record}>
          <div className={styles.recordHead}>
            <span className={styles.recordLabel}>Standing</span>
            <span className={styles.recordRate}>
              {fmtDec(team.win_percentage, 1)}%
              <span className={styles.recordRateLabel}>win rate</span>
            </span>
          </div>
          <div
            className={styles.recordBar}
            role="img"
            aria-label={`${fmtInt(team.wins)} wins, ${fmtInt(team.losses)} losses, ${fmtInt(team.ties)} ties, ${fmtInt(team.no_results)} no results`}
          >
            {segments.map((segment) =>
              segment.value > 0 ? (
                <span
                  key={segment.key}
                  className={`${styles.recordFill} ${styles[`record_${segment.key}`]}`}
                  style={{ width: `${(segment.value / total) * 100}%` }}
                />
              ) : null,
            )}
          </div>
          <div className={styles.recordLegend}>
            {segments.map((segment) => (
              <span key={segment.key}>
                <span
                  className={`${styles.recordDot} ${styles[`recordDot_${segment.key}`]}`}
                  aria-hidden="true"
                />
                {segment.label} <strong className="num">{fmtInt(segment.value)}</strong>
              </span>
            ))}
          </div>
        </div>
      </Panel>

      <KpiGrid
        items={[
          {
            label: "Matches",
            value: fmtInt(team.matches),
            helper: `${fmtInt(team.ties)} ties · ${fmtInt(team.no_results)} no results`,
          },
          { label: "Wins", value: fmtInt(team.wins), helper: "completed wins", accent: "lime" },
          { label: "Losses", value: fmtInt(team.losses), helper: "completed losses", accent: "pink" },
          {
            label: "Win rate",
            value: `${fmtDec(team.win_percentage, 1)}%`,
            helper: "wins / matches",
            accent: "cyan",
          },
        ]}
      />

      <Tabs
        tabs={TABS}
        active={tab}
        onChange={(id) => onTab(id as TabId)}
        ariaLabel="Team record sections"
        idPrefix={TEAM_TABS_ID}
      />

      <div
        id={tabPanelId(TEAM_TABS_ID)}
        role="tabpanel"
        aria-labelledby={tabId(TEAM_TABS_ID, tab)}
        tabIndex={0}
      >
        {tab === "batting" ? <RunScorersPanel rows={team.top_batters} /> : null}
        {tab === "bowling" ? <WicketTakersPanel rows={team.top_bowlers} /> : null}
        {tab === "recent" ? <RecentResultsPanel team={team.team} rows={team.recent} /> : null}
      </div>
    </div>
  );
}

function TeamSkeleton() {
  return (
    <div className="stack-24" aria-hidden="true">
      <div className={`panel panel-focal ${styles.teamHero}`}>
        <div className={styles.teamIdentity}>
          <span className="skeleton" style={{ width: 72, height: 72, borderRadius: 16, flexShrink: 0 }} />
          <div className="stack-8 grow">
            <span className="skeleton skeleton-text" style={{ width: 180 }} />
            <span className="skeleton" style={{ height: 32, width: "52%" }} />
            <span className="skeleton skeleton-text" style={{ width: "62%" }} />
            <span className="skeleton" style={{ height: 24, width: 220, borderRadius: 999 }} />
          </div>
        </div>
        <div className={styles.record}>
          <div className={styles.recordHead}>
            <span className="skeleton skeleton-text" style={{ width: 64, height: 12 }} />
            <span className="skeleton" style={{ width: 88, height: 24 }} />
          </div>
          <span className="skeleton" style={{ height: 10, width: "100%", borderRadius: 999 }} />
          <div className={styles.recordLegend}>
            {[0, 1, 2, 3].map((index) => (
              <span className="skeleton skeleton-text" key={index} style={{ width: 72, height: 12 }} />
            ))}
          </div>
        </div>
      </div>
      <div className="kpi-strip">
        {[0, 1, 2, 3].map((index) => (
          <div className="kpi" key={index}>
            <span className="skeleton skeleton-text" style={{ width: "55%" }} />
            <span className="skeleton" style={{ height: 24, width: "38%" }} />
            <span className="skeleton skeleton-text" style={{ width: "72%" }} />
          </div>
        ))}
      </div>
      <div className="panel stack-8">
        <span className="skeleton" style={{ height: 20, width: 200 }} />
        <span className="skeleton skeleton-text" style={{ width: "100%" }} />
        <span className="skeleton skeleton-text" style={{ width: "94%" }} />
        <span className="skeleton skeleton-text" style={{ width: "97%" }} />
        <span className="skeleton skeleton-text" style={{ width: "90%" }} />
      </div>
    </div>
  );
}

/** Suspense fallback shaped like the teams page. */
export function TeamsSkeleton() {
  return (
    <div className="section" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading teams…</span>
      <div className="container stack-24" aria-hidden="true">
        <div className="hero-copy stack-16">
          <span className="skeleton skeleton-text" style={{ width: 200 }} />
          <span className="skeleton" style={{ height: 44, width: "64%" }} />
          <span className="skeleton skeleton-text" style={{ width: "58%" }} />
        </div>
        <span className="skeleton" style={{ height: 38, width: "100%" }} />
        <TeamSkeleton />
      </div>
    </div>
  );
}
