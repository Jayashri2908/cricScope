"use client";

import { Trophy, Warning } from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Badge } from "@/components/Badge";
import { KpiGrid } from "@/components/Kpi";
import { Select, type SelectOption } from "@/components/Select";
import { Tabs } from "@/components/Tabs";
import { EmptyState, ErrorState, SkeletonLines } from "@/components/States";
import { useData } from "@/components/hooks";
import { fmtDec, fmtInt } from "@/lib/format";
import { getTournament, listTournaments } from "@/lib/data";
import {
  MatchesPanel,
  OverviewPanel,
  PowerBiPanel,
  TeamsPanel,
  VenuesPanel,
} from "./TournamentPanels";
import { shortDate } from "./helpers";

type TabId = "overview" | "teams" | "venues" | "matches" | "powerbi";

const TABS: { id: TabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "teams", label: "Teams" },
  { id: "venues", label: "Venues" },
  { id: "matches", label: "Matches" },
  { id: "powerbi", label: "Power BI" },
];

const TAB_IDS = new Set<string>(TABS.map((tab) => tab.id));

export function TournamentView() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const loadTournaments = useCallback(() => listTournaments(), []);
  const tournaments = useData(loadTournaments, []);

  const list = useMemo(() => tournaments.data ?? [], [tournaments.data]);
  const tournamentParam = searchParams.get("tournament");
  const requestedKey =
    tournamentParam && list.some((item) => item.key === tournamentParam)
      ? tournamentParam
      : null;
  const tournamentKey = requestedKey ?? list[0]?.key ?? "";

  const tabParam = searchParams.get("tab");
  const tab: TabId = tabParam && TAB_IDS.has(tabParam) ? (tabParam as TabId) : "overview";

  const loadDetail = useCallback(
    () => (tournamentKey ? getTournament(tournamentKey) : Promise.resolve(null)),
    [tournamentKey],
  );
  const detail = useData(loadDetail, [tournamentKey]);

  const writeParams = (updates: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const tournamentOptions: SelectOption[] = list.map((item) => ({
    value: item.key,
    label: `${item.label} · ${fmtInt(item.matches)} matches`,
  }));

  const summary = requestedKey
    ? list.find((item) => item.key === requestedKey)
    : list[0];

  return (
    <div className="section">
      <div className="container stack-24">
        {tournaments.error ? (
          <ErrorState
            title="Tournaments could not be loaded"
            message={tournaments.error}
            onRetry={tournaments.reload}
          />
        ) : tournaments.loading && !tournaments.data ? (
          <SkeletonLines n={4} />
        ) : list.length === 0 ? (
          <EmptyState
            title="No tournament data"
            message="Tournament data is not available in this checkout."
            icon={<Trophy size={28} />}
          />
        ) : (
          <>
            <Select
              label="Tournament"
              id="tournament-select"
              value={tournamentKey}
              onChange={(key) => writeParams({ tournament: key })}
              options={tournamentOptions}
            />

            {detail.error ? (
              <ErrorState
                title="That tournament could not be loaded"
                message={detail.error}
                onRetry={detail.reload}
              />
            ) : detail.loading && !detail.data ? (
              <TournamentSkeleton />
            ) : detail.data ? (
              <TournamentReport
                detail={detail.data}
                summary={summary ?? detail.data}
                tab={tab}
                onTab={(id) => writeParams({ tab: id })}
              />
            ) : (
              <div className="note" role="alert">
                <Warning className="note-icon" size={20} weight="duotone" />
                <span>That tournament could not be loaded.</span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function TournamentReport({
  detail,
  summary,
  tab,
  onTab,
}: {
  detail: NonNullable<Awaited<ReturnType<typeof getTournament>>>;
  summary: { kind: string; start_date: string | null; end_date: string | null; matches: number };
  tab: TabId;
  onTab: (tab: TabId) => void;
}) {
  return (
    <div className="stack-24">
      <header className="hero-copy">
        <p className="eyebrow">
          {summary.kind} · {shortDate(summary.start_date)} – {shortDate(summary.end_date)}
        </p>
        <div className="stack-8">
          <h1 className="heading-1">
            {detail.label}, <span className="grad-text">end to end.</span>
          </h1>
          <p className="body-3 muted" style={{ maxWidth: 680 }}>
            Scoring, outcomes, team records, venue behaviour and every covered match from the same
            DuckDB layer that powers the rest of the app.
          </p>
        </div>
        <div className="row-4 row-wrap">
          <Badge tone="lime">{fmtInt(detail.matches)} matches</Badge>
          <Badge tone="neutral">{fmtInt(detail.teams)} teams</Badge>
          <Badge tone="neutral">{fmtInt(detail.runs)} runs</Badge>
          <Badge tone="neutral">{fmtInt(detail.wickets)} wickets</Badge>
        </div>
      </header>

      <KpiGrid
        items={[
          { label: "Matches", value: fmtInt(detail.matches), helper: `${fmtInt(detail.teams)} teams` },
          { label: "Runs", value: fmtInt(detail.runs), helper: "batter runs" },
          {
            label: "Avg 1st innings",
            value: fmtDec(detail.avg_first, 1),
            helper: `${fmtInt(detail.scores_180)} scores of 180+`,
            accent: "cyan",
          },
          {
            label: "Chase win %",
            value: `${fmtDec(detail.chase_pct, 1)}%`,
            helper: `${fmtInt(detail.chase_wins)} of ${fmtInt(detail.decided)} decided`,
            accent: "lime",
          },
          {
            label: "Toss winner win %",
            value: `${fmtDec(detail.toss_pct, 1)}%`,
            helper: "winner also won the toss",
            accent: "pink",
          },
        ]}
      />

      <Tabs
        tabs={TABS}
        active={tab}
        onChange={(id) => onTab(id as TabId)}
        ariaLabel="Tournament report sections"
      />

      {tab === "overview" ? <OverviewPanel detail={detail} /> : null}
      {tab === "teams" ? <TeamsPanel detail={detail} /> : null}
      {tab === "venues" ? <VenuesPanel detail={detail} /> : null}
      {tab === "matches" ? <MatchesPanel detail={detail} /> : null}
      {tab === "powerbi" ? <PowerBiPanel /> : null}
    </div>
  );
}

export function TournamentSkeleton() {
  return (
    <div className="stack-24" aria-hidden="true">
      <div className="hero-copy stack-16">
        <span className="skeleton skeleton-text" style={{ width: 220 }} />
        <span className="skeleton" style={{ height: 40, width: "70%" }} />
        <span className="skeleton skeleton-text" style={{ width: "56%" }} />
      </div>
      <div className="kpi-strip">
        {[0, 1, 2, 3].map((index) => (
          <div className="kpi" key={index}>
            <span className="skeleton skeleton-text" style={{ width: "58%" }} />
            <span className="skeleton" style={{ height: 24, width: "42%" }} />
            <span className="skeleton skeleton-text" style={{ width: "70%" }} />
          </div>
        ))}
      </div>
      <div className="panel stack-8">
        <span className="skeleton" style={{ height: 20, width: 190 }} />
        <span className="skeleton" style={{ height: 280 }} />
      </div>
      <div className="grid-3">
        {[0, 1, 2].map((index) => (
          <div className="feature-tile" key={index}>
            <span className="skeleton" style={{ height: 40, width: 40 }} />
            <span className="skeleton skeleton-text" style={{ width: "70%" }} />
            <span className="skeleton skeleton-text" style={{ width: "90%" }} />
          </div>
        ))}
      </div>
    </div>
  );
}
