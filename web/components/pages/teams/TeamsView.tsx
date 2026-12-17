"use client";

import { Shield, Warning } from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Badge } from "@/components/Badge";
import { KpiGrid } from "@/components/Kpi";
import { Select, type SelectOption } from "@/components/Select";
import { Tabs } from "@/components/Tabs";
import { EmptyState, ErrorState, SkeletonLines } from "@/components/States";
import { useData } from "@/components/hooks";
import { fmtDec, fmtInt } from "@/lib/format";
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

export function TeamsView() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [tab, setTab] = useState<TabId>("batting");

  const loadTeams = useCallback(() => listTeams(), []);
  const teams = useData(loadTeams, []);

  const teamsData = useMemo(() => teams.data ?? [], [teams.data]);
  const teamParam = searchParams.get("team");
  const requested =
    teamParam && teamsData.some((team) => team.team_id === teamParam) ? teamParam : null;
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
          <SkeletonLines n={4} />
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
              <TeamSkeleton />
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
  return (
    <div className="stack-24">
      <header className="hero">
        <div className="hero-copy">
          <p className="eyebrow">Team profile · all T20s</p>
          <div className="stack-8">
            <h1 className="heading-1">{team.team}</h1>
            <p className="body-3 muted">
              Cricsheet covered matches across mens T20Is and five franchise leagues
            </p>
          </div>
          <div className="row-4 row-wrap">
            <Badge tone="lime">{fmtInt(team.matches)} matches</Badge>
            <Badge tone="neutral">{fmtInt(team.wins)} wins</Badge>
            <Badge tone="neutral">{fmtDec(team.win_percentage, 1)}% win rate</Badge>
          </div>
        </div>
        <div className={styles.heroStat}>
          <span className="caption-3 muted">Win rate</span>
          <span className={`num ${styles.heroScore}`}>{fmtDec(team.win_percentage, 1)}%</span>
          <span className="caption-3 muted">
            {fmtInt(team.wins)}W · {fmtInt(team.losses)}L · {fmtInt(team.ties)}T ·{" "}
            {fmtInt(team.no_results)}NR
          </span>
        </div>
      </header>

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
      />

      {tab === "batting" ? <RunScorersPanel rows={team.top_batters} /> : null}
      {tab === "bowling" ? <WicketTakersPanel rows={team.top_bowlers} /> : null}
      {tab === "recent" ? <RecentResultsPanel team={team.team} rows={team.recent} /> : null}
    </div>
  );
}

function TeamSkeleton() {
  return (
    <div className="stack-24" aria-hidden="true">
      <div className="hero">
        <div className="hero-copy stack-16">
          <span className="skeleton skeleton-text" style={{ width: 180 }} />
          <span className="skeleton" style={{ height: 44, width: "55%" }} />
          <span className="skeleton skeleton-text" style={{ width: "62%" }} />
        </div>
        <span className={`skeleton ${styles.heroStat}`} style={{ minHeight: 128 }} />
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
    <div className="section">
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
