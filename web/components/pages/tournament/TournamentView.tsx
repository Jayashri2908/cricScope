"use client";

import {
  FlagCheckered,
  ListNumbers,
  Trophy,
  UsersThree,
  Warning,
} from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Badge } from "@/components/Badge";
import { Panel } from "@/components/Panel";
import { Select, type SelectOption } from "@/components/Select";
import { Tabs, tabId, tabPanelId } from "@/components/Tabs";
import { EmptyState, ErrorState, SkeletonLines } from "@/components/States";
import { useData } from "@/components/hooks";
import { fmtInt } from "@/lib/format";
import { getTournament, listTournaments } from "@/lib/data";
import {
  MatchesPanel,
  OverviewPanel,
  PowerBiPanel,
  TeamsPanel,
  VenuesPanel,
} from "./TournamentPanels";
import { date10, shortDate, tournamentResultText } from "./helpers";
import styles from "./tournament.module.css";

type TabId = "overview" | "teams" | "venues" | "matches" | "powerbi";

const TABS: { id: TabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "teams", label: "Teams" },
  { id: "venues", label: "Venues" },
  { id: "matches", label: "Matches" },
  { id: "powerbi", label: "Power BI" },
];

const TAB_IDS = new Set<string>(TABS.map((tab) => tab.id));
const TOURNAMENT_TABS_ID = "tournament-sections";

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
          <div role="status" aria-live="polite" aria-busy="true">
            <span className="sr-only">Loading tournaments…</span>
            <SkeletonLines n={4} />
          </div>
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
  const matches = useMemo(
    () =>
      [...detail.matches_list].sort((a, b) =>
        a.match_date === b.match_date
          ? a.match_id.localeCompare(b.match_id)
          : a.match_date.localeCompare(b.match_date),
      ),
    [detail.matches_list],
  );
  const final = matches.length > 0 ? matches[matches.length - 1] : null;
  const champion = final?.winner ?? null;
  const finalVenue = final ? final.venue || final.city || "Venue TBC" : "No covered matches";
  const finalResult = final ? tournamentResultText(final) : "No final on record";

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
      </header>

      <section className={styles.phaseBento} aria-label="Tournament at a glance">
        <Panel as="article" tone="focal" className={styles.phaseCard}>
          <span className={styles.phaseKicker}>
            <Trophy size={14} weight="fill" aria-hidden />
            Champion
          </span>
          <span className={styles.phaseValue}>{champion ?? "No result"}</span>
          <span className={styles.phaseCaption}>{finalResult}</span>
        </Panel>
        <Panel as="article" className={styles.phaseCard}>
          <span className={styles.phaseKicker}>
            <FlagCheckered size={14} weight="duotone" aria-hidden />
            Final
          </span>
          <span className={styles.phaseValue}>
            {final ? `${final.team1} vs ${final.team2}` : "—"}
          </span>
          <span className={styles.phaseCaption}>
            {final ? `${date10(final.match_date)} · ${finalVenue}` : "No covered matches"}
          </span>
          {final?.super_over ? <Badge tone="pink">Super Over</Badge> : null}
        </Panel>
        <Panel as="article" className={styles.phaseCard}>
          <span className={styles.phaseKicker}>
            <UsersThree size={14} weight="duotone" aria-hidden />
            Teams
          </span>
          <span className={`num ${styles.phaseValue}`}>{fmtInt(detail.teams)}</span>
          <span className={styles.phaseCaption}>competing sides</span>
        </Panel>
        <Panel as="article" className={styles.phaseCard}>
          <span className={styles.phaseKicker}>
            <ListNumbers size={14} weight="duotone" aria-hidden />
            Matches
          </span>
          <span className={`num ${styles.phaseValue}`}>{fmtInt(detail.matches)}</span>
          <span className={styles.phaseCaption}>
            {fmtInt(detail.decided)} decided · {fmtInt(detail.scores_180)} scores of 180+
          </span>
        </Panel>
      </section>

      <Tabs
        tabs={TABS}
        active={tab}
        onChange={(id) => onTab(id as TabId)}
        ariaLabel="Tournament report sections"
        idPrefix={TOURNAMENT_TABS_ID}
      />

      <div
        id={tabPanelId(TOURNAMENT_TABS_ID)}
        role="tabpanel"
        aria-labelledby={tabId(TOURNAMENT_TABS_ID, tab)}
        tabIndex={0}
        className="stack-24"
      >
        {tab === "overview" ? <OverviewPanel detail={detail} /> : null}
        {tab === "teams" ? <TeamsPanel detail={detail} /> : null}
        {tab === "venues" ? <VenuesPanel detail={detail} /> : null}
        {tab === "matches" ? <MatchesPanel detail={detail} /> : null}
        {tab === "powerbi" ? <PowerBiPanel /> : null}
      </div>
    </div>
  );
}

export function TournamentSkeleton() {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading tournament…</span>
      <div className="stack-24" aria-hidden="true">
      <div className="hero-copy stack-16">
        <span className="skeleton skeleton-text" style={{ width: 220 }} />
        <span className="skeleton" style={{ height: 40, width: "70%" }} />
        <span className="skeleton skeleton-text" style={{ width: "56%" }} />
      </div>
      <div className={styles.phaseBento}>
        {[0, 1, 2, 3].map((index) => (
          <div className="panel" key={index}>
            <span className="skeleton skeleton-text" style={{ width: 84, height: 12, marginBottom: 10 }} />
            <span className="skeleton" style={{ height: 26, width: "82%", marginBottom: 8 }} />
            <span className="skeleton skeleton-text" style={{ width: "64%", height: 12 }} />
          </div>
        ))}
      </div>
      <span className="skeleton" style={{ height: 36, width: "100%", borderRadius: 10 }} />
      <div className="panel stack-8">
        <span className="skeleton" style={{ height: 20, width: 190 }} />
        <span className="skeleton" style={{ height: 280 }} />
      </div>
      </div>
    </div>
  );
}
