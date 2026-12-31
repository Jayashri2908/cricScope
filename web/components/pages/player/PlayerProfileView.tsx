"use client";

/**
 * Player profile page.
 * URL state: ?player=<id> (default ba607b88), optional ?format=<FormatName>
 * and ?so=1. All control changes rewrite the query with router.replace.
 */

import { LocalDataGate } from "@/components/pages/player/LocalDataGate";
import {
  DonutChart,
  DonutLegend,
  PhaseBarsChart,
  PhaseRadarChart,
  RecentFormChart,
  RunsBySeasonChart,
  WicketsBySeasonChart,
  battingFormRows,
  bowlingFormRows,
  toDonutSlices,
} from "@/components/pages/player/charts";
import { PlayerSkeleton } from "@/components/pages/player/PlayerSkeleton";
import { FormTab, MatchupsTab, VenuesTab } from "@/components/pages/player/analysis-tabs";
import { PHASE_BENCHMARKS, SignalCards } from "@/components/pages/player/signal-cards";
import styles from "@/components/pages/player/player.module.css";
import heroStyles from "@/components/pages/player/player-hero.module.css";
import { PlayerHeroStage } from "@/components/pages/player/PlayerHeroStage";
import { PLAYER_MEDIA } from "@/lib/player-media";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { EmptyState, ErrorState } from "@/components/States";
import { StatCard, type StatCardProps } from "@/components/Kpi";
import { Panel } from "@/components/Panel";
import { PlayerPicker } from "@/components/pages/player/PlayerPicker";
import { SectionHeading } from "@/components/PageHeader";
import { SegmentedControl } from "@/components/SegmentedControl";
import { Tabs, tabId, tabPanelId } from "@/components/Tabs";
import { DataTable, type Column } from "@/components/DataTable";
import { ResultChip } from "@/components/Badge";
import { useData } from "@/components/hooks";
import { FORMATS, PLAYER_META, type FormatName } from "@/lib/constants";
import { getPlayer, getPlayerSplit, listPlayers, toFloat, toInt } from "@/lib/data";
import { fmtDec, fmtInt, initials, score } from "@/lib/format";
import type {
  PlayerProfile,
  PlayerSplit,
  RecentBatting,
  RecentBowling,
  SeasonValue,
} from "@/lib/types";
import {
  Check,
  Cricket,
  Info,
  LinkSimple,
} from "@phosphor-icons/react/dist/ssr";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

const DEFAULT_PLAYER_ID = "ba607b88";
const PROFILE_TABS_ID = "profile-sections";

const KIND_LABEL: Record<string, { label: string; tone: "cyan" | "lime" | "amber" }> = {
  batting: { label: "Batter", tone: "cyan" },
  bowling: { label: "Bowler", tone: "lime" },
  allrounder: { label: "All rounder", tone: "amber" },
};

function isFormatName(value: string | null): value is FormatName {
  return value !== null && (FORMATS as readonly string[]).includes(value);
}

/** Optimistic echo of a URL backed value so controls feel instant. */
function useOptimisticParam(urlValue: string): [string, (v: string) => void] {
  const [pending, setPending] = useState<string | null>(null);
  const timer = useRef<number | null>(null);
  useEffect(() => {
    if (pending !== null && pending === urlValue) setPending(null);
  }, [urlValue, pending]);
  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    []
  );
  const set = useCallback((v: string) => {
    setPending(v);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setPending(null), 800);
  }, []);
  return [pending ?? urlValue, set];
}

/** Composed info state for tabs without a sample in the selected format. */
function InfoNote({ children }: { children: React.ReactNode }) {
  return (
    <div className={styles.miniInfo} role="note">
      <Info size={18} weight="duotone" color="var(--amber)" style={{ flexShrink: 0, marginTop: 1 }} aria-hidden />
      <p className="body-6 muted">{children}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* KPI definitions per player kind                                      */
/* ------------------------------------------------------------------ */

function battingKpis(split: PlayerSplit): { primary: StatCardProps[]; secondary: StatCardProps[] } {
  return {
    primary: [
      { label: "Matches", value: fmtInt(toInt(split.matches)), helper: "career", accent: "cyan" },
      { label: "Innings", value: fmtInt(toInt(split.innings)), helper: split.format },
      { label: "Runs", value: fmtInt(toInt(split.runs)), helper: "career" },
      { label: "Average", value: fmtDec(toFloat(split.average)), helper: "per dismissal" },
      { label: "Strike rate", value: fmtDec(toFloat(split.strike_rate)), helper: "runs per 100 balls" },
    ],
    secondary: [
      { label: "Fifties", value: fmtInt(toInt(split.fifties)), helper: "career" },
      { label: "Hundreds", value: fmtInt(toInt(split.hundreds)), helper: "career" },
      { label: "High score", value: split.high_score, helper: "best innings" },
      { label: "Not outs", value: fmtInt(toInt(split.not_outs)), helper: "career" },
      { label: "Balls faced", value: fmtInt(toInt(split.balls_faced)), helper: "career" },
    ],
  };
}

function bowlingKpis(split: PlayerSplit, profile: PlayerProfile): { primary: StatCardProps[]; secondary: StatCardProps[] } {
  return {
    primary: [
      { label: "Matches", value: fmtInt(toInt(split.matches)), helper: "career", accent: "cyan" },
      { label: "Innings", value: fmtInt(toInt(split.innings)), helper: split.format },
      { label: "Wickets", value: fmtInt(toInt(split.wickets)), helper: "career" },
      { label: "Economy", value: fmtDec(toFloat(split.economy)), helper: "runs per over" },
      { label: "Bowl avg", value: fmtDec(toFloat(split.bowling_average)), helper: "runs per wicket" },
    ],
    secondary: [
      { label: "Bowl SR", value: fmtDec(toFloat(split.bowling_sr)), helper: "balls per wicket" },
      { label: "Best", value: split.best_bowling, helper: "innings" },
      { label: "Catches", value: fmtInt(toInt(profile.catches)), helper: "career" },
      { label: "Run outs", value: fmtInt(toInt(profile.run_outs)), helper: "career" },
      { label: "Runs", value: fmtInt(toInt(split.runs)), helper: "batting" },
    ],
  };
}

function allrounderKpis(split: PlayerSplit): { primary: StatCardProps[]; secondary: StatCardProps[] } {
  return {
    primary: [
      { label: "Matches", value: fmtInt(toInt(split.matches)), helper: "career", accent: "cyan" },
      { label: "Runs", value: fmtInt(toInt(split.runs)), helper: "career" },
      { label: "Wickets", value: fmtInt(toInt(split.wickets)), helper: "career" },
      { label: "Bat SR", value: fmtDec(toFloat(split.strike_rate)), helper: "runs per 100 balls" },
      { label: "Economy", value: fmtDec(toFloat(split.economy)), helper: "runs per over" },
    ],
    secondary: [
      { label: "Bat avg", value: fmtDec(toFloat(split.average)), helper: "per dismissal" },
      { label: "Bowl avg", value: fmtDec(toFloat(split.bowling_average)), helper: "runs per wicket" },
      { label: "High score", value: split.high_score, helper: "best innings" },
      { label: "Best bowling", value: split.best_bowling, helper: "innings" },
      {
        label: "50s / 100s",
        value: `${fmtInt(toInt(split.fifties))} / ${fmtInt(toInt(split.hundreds))}`,
        helper: "career",
      },
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Recent tables                                                       */
/* ------------------------------------------------------------------ */

const battingColumns: Column<RecentBatting>[] = [
  {
    key: "opponent",
    header: "Opponent",
    render: (row) => <span className="title-4">{row.opponent ?? "—"}</span>,
  },
  {
    key: "runs",
    header: "Runs",
    align: "right",
    render: (row) => <strong>{score(toInt(row.runs), row.not_out)}</strong>,
  },
  { key: "balls", header: "Balls", align: "right", render: (row) => fmtInt(toInt(row.balls)) },
  { key: "sr", header: "SR", align: "right", render: (row) => fmtDec(row.sr) },
  { key: "result", header: "Result", align: "center", render: (row) => <ResultChip result={row.result} /> },
  {
    key: "venue",
    header: "Venue",
    render: (row) => <span className="faint">{row.venue ?? "—"}</span>,
  },
  { key: "date", header: "Date", render: (row) => <span className="faint">{row.date}</span> },
];

const bowlingColumns: Column<RecentBowling>[] = [
  {
    key: "opponent",
    header: "Opponent",
    render: (row) => <span className="title-4">{row.opponent ?? "—"}</span>,
  },
  { key: "overs", header: "O", align: "right", render: (row) => String(row.overs ?? "—") },
  { key: "runs", header: "R", align: "right", render: (row) => fmtInt(toInt(row.runs)) },
  {
    key: "wickets",
    header: "W",
    align: "right",
    render: (row) => <strong>{fmtInt(toInt(row.wickets))}</strong>,
  },
  { key: "econ", header: "Econ", align: "right", render: (row) => fmtDec(row.economy) },
  { key: "result", header: "Result", align: "center", render: (row) => <ResultChip result={row.result} /> },
  {
    key: "venue",
    header: "Venue",
    render: (row) => <span className="faint">{row.venue ?? "—"}</span>,
  },
  { key: "date", header: "Date", render: (row) => <span className="faint">{row.date}</span> },
];

/* ------------------------------------------------------------------ */
/* Main view                                                           */
/* ------------------------------------------------------------------ */

export function PlayerProfileView() {
  return (
    <LocalDataGate>
      <PlayerProfileInner />
    </LocalDataGate>
  );
}

function PlayerProfileInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const playerParam = searchParams.get("player");
  const requestedId = playerParam && playerParam.trim() !== "" ? playerParam.trim() : DEFAULT_PLAYER_ID;
  const formatParam = searchParams.get("format");
  const format: FormatName = isFormatName(formatParam) ? formatParam : "All T20s";
  const soParam = searchParams.get("so") === "1";

  const setParams = useCallback(
    (mutate: (params: URLSearchParams) => void) => {
      const params = new URLSearchParams(searchParams.toString());
      mutate(params);
      const qs = params.toString();
      router.replace(qs ? `/player?${qs}` : "/player", { scroll: false });
    },
    [router, searchParams]
  );

  // Normalize the URL once so a bare /player visit becomes shareable.
  useEffect(() => {
    if (!searchParams.get("player")) {
      setParams((params) => params.set("player", DEFAULT_PLAYER_ID));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Top 250 picker source.
  const loadTopPlayers = useCallback(() => listPlayers(), []);
  const {
    data: topPlayers,
    loading: topLoading,
    error: topError,
    reload: reloadTop,
  } = useData(loadTopPlayers, []);

  // Profile fetch; unknown ids fall back to the default player. The resolved
  // request id travels with the data so the URL-normalising effect below never
  // mistakes a still-loading player for an unknown id and rewrites it back.
  const loadProfile = useCallback(async () => {
    const direct = await getPlayer(requestedId, soParam);
    const profile =
      direct ?? (requestedId !== DEFAULT_PLAYER_ID ? await getPlayer(DEFAULT_PLAYER_ID, soParam) : null);
    return profile ? { profile, requestedId } : null;
  }, [requestedId, soParam]);
  const {
    data: loadedProfile,
    loading: profileLoading,
    error: profileError,
    reload: reloadProfile,
  } = useData(loadProfile, [requestedId, soParam]);
  const profile = loadedProfile?.profile ?? null;

  // Only normalise the URL after the request for the current id has finished.
  useEffect(() => {
    if (profileLoading || !loadedProfile) return;
    if (loadedProfile.requestedId !== requestedId) return;
    if (loadedProfile.profile.id !== requestedId) {
      setParams((params) => params.set("player", loadedProfile.profile.id));
    }
  }, [loadedProfile, profileLoading, requestedId, setParams]);

  const [shownFormat, setShownFormat] = useOptimisticParam(format);
  const [shownSo, setShownSo] = useOptimisticParam(soParam ? "1" : "0");

  // Remember the label of a newly picked player so the picker shows the
  // selection immediately while the new profile loads.
  const [pendingPlayer, setPendingPlayer] = useState<{ id: string; name?: string } | null>(null);
  useEffect(() => {
    if (pendingPlayer && !profileLoading && profile?.id === pendingPlayer.id) {
      setPendingPlayer(null);
    }
  }, [pendingPlayer, profileLoading, profile]);

  const selectPlayer = useCallback(
    (id: string, name?: string) => {
      setPendingPlayer({ id, name });
      setParams((params) => params.set("player", id));
    },
    [setParams]
  );
  const changeFormat = useCallback(
    (value: string) => {
      setShownFormat(value);
      setParams((params) => {
        if (value === "All T20s") params.delete("format");
        else params.set("format", value);
      });
    },
    [setParams, setShownFormat]
  );
  const changeSo = useCallback(
    (value: string) => {
      setShownSo(value);
      setParams((params) => {
        if (value === "1") params.set("so", "1");
        else params.delete("so");
      });
    },
    [setParams, setShownSo]
  );

  // Share link with copied confirmation.
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");
  const copyTimer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (copyTimer.current) window.clearTimeout(copyTimer.current);
    },
    []
  );
  const copyLink = useCallback(() => {
    const copyId = profileLoading && requestedId ? requestedId : (profile?.id ?? requestedId);
    const url = `${window.location.origin}/player?player=${copyId}`;
    navigator.clipboard
      .writeText(url)
      .then(() => setCopyState("copied"))
      .catch(() => setCopyState("error"));
    if (copyTimer.current) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopyState("idle"), 2400);
  }, [profile, profileLoading, requestedId]);

  const [tab, setTab] = useState("overview");

  /* ---------------------------------------------------------------- */
  /* Render states                                                     */
  /* ---------------------------------------------------------------- */

  if (profileError) {
    return (
      <div className="container section-tight">
        <ErrorState
          title="This profile could not be loaded"
          message="We couldn't read the career records for this player. The database may still be loading, or the snapshot is missing."
          onRetry={reloadProfile}
        />
      </div>
    );
  }

  if (!profile) {
    if (profileLoading) return <PlayerSkeleton />;
    return (
      <div className="container section-tight">
        <EmptyState
          title="Player not found"
          message="We couldn't find this player in the database. Check the link, or search for another player from the list."
          icon={<Cricket size={20} weight="duotone" aria-hidden />}
          action={
            <Button variant="secondary" size="sm" onClick={reloadProfile}>
              Try again
            </Button>
          }
        />
      </div>
    );
  }

  // Keep the page mounted while the next profile loads: the picker echoes the
  // new selection immediately and stale sections dim until data arrives.
  const switching =
    requestedId !== profile.id ||
    (pendingPlayer !== null && pendingPlayer.id !== profile.id);
  const pickerId =
    pendingPlayer && pendingPlayer.id !== profile.id
      ? pendingPlayer.id
      : switching
        ? requestedId
        : profile.id;
  const pendingName = pendingPlayer?.id === pickerId ? pendingPlayer.name : undefined;
  const pickerName = pendingName ?? (switching ? "Loading player…" : profile.name);
  const busy = profileLoading || switching;

  const split = getPlayerSplit(profile, format);
  const kind = profile.kind;
  const isBatting = kind === "batting" || kind === "allrounder";
  const isBowling = kind === "bowling" || kind === "allrounder";
  const pureBowler = isBowling && !isBatting;
  const kindInfo = KIND_LABEL[kind] ?? KIND_LABEL.batting;

  const kpis =
    kind === "batting"
      ? battingKpis(split)
      : kind === "bowling"
        ? bowlingKpis(split, profile)
        : allrounderKpis(split);

  const heroMeta: string[] = [];
  if (profile.batting && profile.batting !== "—") heroMeta.push(profile.batting);
  if (profile.bowling && profile.bowling !== "—") heroMeta.push(profile.bowling);
  if (profile.age) heroMeta.push(`Age ${profile.age}`);
  if (profile.born && profile.born !== "") heroMeta.push(profile.born);

  const heroLine = [profile.country, profile.role, profile.team].filter(
    (part) => part && part.trim() !== ""
  );
  const shirtNumber = PLAYER_META[profile.id]?.shirtNumber;
  const monogram = initials(profile.name);
  const heroMedia = PLAYER_MEDIA[profile.id];
  const heroStats = isBatting
    ? [
        { label: "Runs", value: fmtInt(toInt(split.runs)), primary: true },
        { label: "Strike rate", value: fmtDec(toFloat(split.strike_rate)) },
        { label: "Matches", value: fmtInt(toInt(split.matches)) },
        { label: "Wickets", value: fmtInt(toInt(split.wickets)) },
      ]
    : [
        { label: "Wickets", value: fmtInt(toInt(split.wickets)), primary: true },
        { label: "Economy", value: fmtDec(toFloat(split.economy)) },
        { label: "Matches", value: fmtInt(toInt(split.matches)) },
        { label: "Runs", value: fmtInt(toInt(split.runs)) },
      ];
  const scopeKey = `${profile.id}:${format}:${soParam ? "1" : "0"}`;

  return (
    <div
      className="container section-tight stack-24"
      aria-busy={busy || undefined}
    >
      <span className="sr-only" role="status" aria-live="polite">
        {busy
          ? switching
            ? `Loading ${pendingName ?? "player"} profile…`
            : "Updating statistics…"
          : ""}
      </span>
      {/* Hero ------------------------------------------------------- */}
      <section
        className={`panel panel-focal ${styles.hero} ${busy ? styles.updating : ""} ${heroStyles.photoHero}`.trim()}
        aria-label="Player summary"
      >
        <div className={styles.heroGrid}>
          <div className={`${styles.heroIdentity} ${heroStyles.photoHeroIdentity}`.trim()}>
            <PlayerHeroStage
              key={profile.id}
              photo={heroMedia}
              monogram={monogram}
              shirtNumber={shirtNumber}
              kind={kind}
            />
            <div className={`stack-8 ${heroStyles.photoCopy}`.trim()}>
              <div className="row-8 row-wrap">
                <span className="eyebrow">Player profile · {split.format}</span>
                <Badge tone={kindInfo.tone}>{kindInfo.label}</Badge>
              </div>
              <h1 className="heading-3 grad-text">{profile.name}</h1>
              {heroLine.length > 0 ? (
                <p className="body-3 muted">{heroLine.join(" · ")}</p>
              ) : null}
              {heroMeta.length > 0 ? (
                <div className="row-8 row-wrap">
                  {heroMeta.map((meta) => (
                    <Badge key={meta} tone="neutral">
                      {meta}
                    </Badge>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          <div className={styles.heroSide}>
            <dl className={styles.heroStats}>
              {heroStats.map((stat) => (
                <div
                  key={stat.label}
                  className={`${styles.heroStat} ${stat.primary ? styles.heroStatPrimary : ""}`.trim()}
                >
                  <dt>{stat.label}</dt>
                  <dd className="num">{stat.value}</dd>
                </div>
              ))}
            </dl>
            <div className={styles.heroQuiet}>
              <Button variant="secondary" size="sm" onClick={copyLink}>
                {copyState === "copied" ? (
                  <Check size={14} weight="bold" aria-hidden />
                ) : (
                  <LinkSimple size={14} weight="bold" aria-hidden />
                )}
                {copyState === "copied" ? "Link copied" : "Copy link"}
              </Button>
              <Badge tone="neutral">Cricsheet DuckDB</Badge>
            </div>
            <span className="caption-4 faint" aria-live="polite">
              {copyState === "error"
                ? "Couldn't copy. Use the share code at the bottom of the page."
                : ""}
            </span>
          </div>
        </div>
      </section>

      {/* Sticky toolbar --------------------------------------------- */}
      <section className={styles.toolbar} aria-label="Player and format controls">
        <div className={styles.toolbarControls}>
          {topError ? (
            <div className="stack-8" style={{ flex: "1 1 320px" }} role="alert">
              <p className="caption-2 muted">{topError}</p>
              <div>
                <Button variant="secondary" size="sm" onClick={reloadTop}>
                  Reload player list
                </Button>
              </div>
            </div>
          ) : (
            <PlayerPicker
              compact
              playerId={pickerId}
              playerName={pickerName}
              topPlayers={topPlayers ?? []}
              topLoading={topLoading}
              onSelect={selectPlayer}
            />
          )}

          <div className={styles.toolbarFormat}>
            <SegmentedControl
              value={shownFormat}
              onChange={changeFormat}
              options={FORMATS.map((f) => ({ value: f, label: f }))}
              ariaLabel="Format"
            />
          </div>

          <button
            type="button"
            role="checkbox"
            aria-checked={shownSo === "1"}
            aria-label="Super Overs — include in stats"
            title="Super Over innings are excluded by default. Turn on to include them."
            className={`${styles.soToggle} ${shownSo === "1" ? styles.soToggleOn : ""}`.trim()}
            onClick={() => changeSo(shownSo === "1" ? "0" : "1")}
          >
            <span className={styles.soBox} aria-hidden>
              <Check size={11} weight="bold" />
            </span>
            Super Overs
          </button>
        </div>

        <div className={styles.toolbarTabs}>
          <Tabs
            idPrefix={PROFILE_TABS_ID}
            tabs={[
              { id: "overview", label: "Overview" },
              { id: "form", label: "Form" },
              { id: "venues", label: "Venues" },
              { id: "matchups", label: "Matchups" },
              { id: "batting", label: "Batting" },
              { id: "bowling", label: "Bowling" },
              { id: "fielding", label: "Fielding" },
              { id: "recent", label: "Recent" },
            ]}
            active={tab}
            onChange={setTab}
            ariaLabel="Profile sections"
          />
        </div>
      </section>

      {/* Computed signals ------------------------------------------- */}
      <section aria-label="Form signals" className={busy ? styles.updating : undefined}>
        <SignalCards
          key={scopeKey}
          playerId={profile.id}
          formatName={format}
          includeSuperOver={soParam}
          split={split}
          isBatting={isBatting}
          isBowling={isBowling}
        />
      </section>

      {/* KPI grids -------------------------------------------------- */}
      <section
        aria-label="Career statistics"
        className={busy ? styles.updating : undefined}
      >
        <div className={styles.kpiGrid}>
          {[...kpis.primary, ...kpis.secondary].map((item, index) => (
            <StatCard key={index} {...item} primary={index === 0} />
          ))}
        </div>
      </section>

      {/* Tab content ------------------------------------------------ */}
      <section
        aria-label="Profile detail"
        className={busy ? styles.updating : undefined}
      >
        <div
          id={tabPanelId(PROFILE_TABS_ID)}
          className="stack-24"
          role="tabpanel"
          aria-labelledby={tabId(PROFILE_TABS_ID, tab)}
          tabIndex={0}
        >
          {tab === "overview" ? (
            <OverviewTab split={split} pureBowler={pureBowler} isBatting={isBatting} />
          ) : null}
          {tab === "form" ? (
            <FormTab
              playerId={profile.id}
              playerName={profile.name}
              formatName={format}
              includeSuperOver={soParam}
              isBatting={isBatting}
              isBowling={isBowling}
            />
          ) : null}
          {tab === "venues" ? (
            <VenuesTab
              playerId={profile.id}
              playerName={profile.name}
              formatName={format}
              includeSuperOver={soParam}
              isBatting={isBatting}
              isBowling={isBowling}
            />
          ) : null}
          {tab === "matchups" ? (
            <MatchupsTab
              playerId={profile.id}
              playerName={profile.name}
              formatName={format}
              includeSuperOver={soParam}
              isBatting={isBatting}
              isBowling={isBowling}
            />
          ) : null}
          {tab === "batting" ? <BattingTab split={split} enabled={isBatting} /> : null}
          {tab === "bowling" ? <BowlingTab split={split} enabled={isBowling} /> : null}
          {tab === "fielding" ? <FieldingTab split={split} /> : null}
          {tab === "recent" ? <RecentTab split={split} isBatting={isBatting} isBowling={isBowling} /> : null}
        </div>
      </section>

      {/* Share footer ----------------------------------------------- */}
      <section className="panel" aria-label="Share this profile">
        <div className="spread row-wrap">
          <div className="stack-4">
            <span className="title-4">Share this profile</span>
            <span className="caption-4 faint">
              Append the player id to the app URL, or copy a ready made link.
            </span>
          </div>
          <div className="row-8 row-wrap">
            <code className={styles.shareCode}>?player={profile.id}</code>
            <Badge tone="neutral">Cricsheet DuckDB</Badge>
          </div>
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Tab panels                                                          */
/* ------------------------------------------------------------------ */

function phaseHasData(values: { Powerplay: number; Middle: number; Death: number }): boolean {
  return values.Powerplay > 0 || values.Middle > 0 || values.Death > 0;
}

const BAT_BENCH = { Powerplay: 130, Middle: 130, Death: 150 };
const BOWL_BENCH = { Powerplay: 7.5, Middle: 7.5, Death: 8.5 };

function OverviewTab({
  split,
  pureBowler,
  isBatting,
}: {
  split: PlayerSplit;
  pureBowler: boolean;
  isBatting: boolean;
}) {
  const seasonRows = pureBowler ? split.season_wickets : split.season_runs;
  const phaseValues = isBatting ? split.phase_sr : split.phase_econ;
  const phaseLabel = isBatting ? "Strike rate" : "Economy";
  const benchmark = isBatting ? BAT_BENCH : BOWL_BENCH;
  const mode = pureBowler ? "bowling" : "batting";
  const formRows = mode === "bowling" ? bowlingFormRows(split.recent_bowling) : battingFormRows(split.recent);
  const donutSource = mode === "bowling" ? split.wicket_types : split.dismissals;
  const donutSlices = toDonutSlices(donutSource);

  const seasonBest = seasonRows.reduce<{ season: string; value: number } | null>((best, row) => {
    const value = (pureBowler ? row.wickets : row.runs) ?? 0;
    if (value <= 0) return best;
    return !best || value > best.value ? { season: String(row.season), value } : best;
  }, null);
  const seasonCount = seasonRows.filter(
    (row) => ((pureBowler ? row.wickets : row.runs) ?? 0) > 0
  ).length;

  const recentCount = mode === "bowling" ? split.recent_bowling.length : split.recent.length;
  const recentWins = (mode === "bowling" ? split.recent_bowling : split.recent).filter(
    (row) => row.result === "W"
  ).length;
  const winRate = recentCount > 0 ? Math.round((100 * recentWins) / recentCount) : 0;
  const formStats =
    mode === "bowling"
      ? [
          {
            label: "Wickets",
            value: fmtInt(split.recent_bowling.reduce((sum, row) => sum + toInt(row.wickets), 0)),
          },
          {
            label: "Best spell",
            value: fmtInt(
              split.recent_bowling.reduce((top, row) => Math.max(top, toInt(row.wickets)), 0)
            ),
          },
          {
            label: "Avg economy",
            value: fmtDec(
              split.recent_bowling.length
                ? split.recent_bowling.reduce((sum, row) => sum + toFloat(row.economy), 0) /
                    split.recent_bowling.length
                : 0,
              2
            ),
          },
          { label: "Win rate", value: `${winRate}%` },
        ]
      : [
          {
            label: "Runs",
            value: fmtInt(split.recent.reduce((sum, row) => sum + toInt(row.runs), 0)),
          },
          {
            label: "Best",
            value: (() => {
              const best = split.recent.reduce<(typeof split.recent)[number] | null>(
                (top, row) => (!top || toInt(row.runs) > toInt(top.runs) ? row : top),
                null
              );
              return best ? `${fmtInt(toInt(best.runs))}${best.not_out ? "*" : ""}` : "—";
            })(),
          },
          {
            label: "Avg SR",
            value: fmtDec(
              split.recent.length
                ? split.recent.reduce((sum, row) => sum + toFloat(row.sr), 0) / split.recent.length
                : 0
            ),
          },
          { label: "Win rate", value: `${winRate}%` },
        ];

  return (
    <div className={styles.bento}>
      <Panel
        tone="focal"
        className={styles.bentoLead}
        title={pureBowler ? "Wickets by season" : "Runs by season"}
        hint={`${split.format} season split`}
      >
        <div className={styles.seasonChart}>
          {seasonRows.length === 0 ? (
            <EmptyState title="No season data" message="No season records for this format yet." />
          ) : pureBowler ? (
            <WicketsBySeasonChart data={seasonRows} fill />
          ) : (
            <RunsBySeasonChart data={seasonRows} fill />
          )}
        </div>
        {seasonBest ? (
          <p className={styles.insightCaption}>
            <strong>Best season: {seasonBest.season}</strong> · {fmtInt(seasonBest.value)}{" "}
            {pureBowler ? "wickets" : "runs"}
            {seasonCount > 1 ? ` · ${seasonCount} seasons with data` : ""}
          </p>
        ) : null}
      </Panel>

      <div className={styles.bentoCol}>
        <Panel title={`${phaseLabel} by phase`} hint={`${split.format} · phase benchmark`}>
          {phaseHasData(phaseValues) ? (
            <PhaseRadarChart values={phaseValues} label={phaseLabel} benchmark={benchmark} />
          ) : (
            <EmptyState
              title="No phase data"
              message="No phase records for this format yet."
            />
          )}
        </Panel>
        <Panel
          title={mode === "batting" ? "Dismissal mix" : "Wicket types"}
          hint={mode === "batting" ? "How the player is dismissed" : "How the player takes wickets"}
        >
          {donutSlices.length === 0 ? (
            <EmptyState
              title={mode === "batting" ? "No dismissals recorded" : "No wickets recorded"}
              message={`No ${mode === "batting" ? "dismissal" : "wicket"} records for this format yet.`}
            />
          ) : (
            <>
              <DonutChart slices={donutSlices} />
              <DonutLegend slices={donutSlices} />
            </>
          )}
        </Panel>
      </div>

      <Panel
        className={styles.bentoWide}
        title="Recent form"
        hint={`Last five ${mode === "bowling" ? "spells" : "innings"} · gold = win, pink = loss`}
      >
        {formRows.length === 0 ? (
          <EmptyState
            title="No recent sample"
            message={
              mode === "bowling"
                ? "No recent bowling spells in this format."
                : "No recent batting innings in this format."
            }
          />
        ) : (
          <div className={styles.formSplit}>
            <div className={styles.formChart}>
              <RecentFormChart rows={formRows} mode={mode} />
            </div>
            <dl className={styles.formSide} aria-label="Recent form summary">
              {formStats.map((stat) => (
                <div className={styles.formStat} key={stat.label}>
                  <dt>{stat.label}</dt>
                  <dd className="num">{stat.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </Panel>
    </div>
  );
}

function BattingTab({ split, enabled }: { split: PlayerSplit; enabled: boolean }) {
  if (!enabled) {
    return <InfoNote>This player has no batting sample in the selected format.</InfoNote>;
  }
  const donutSlices = toDonutSlices(split.dismissals);
  return (
    <div className="stack-24">
      <Panel title="Runs by season" hint="Season by season run output">
        {split.season_runs.length === 0 ? (
          <EmptyState title="No season data" message="No batting records for this format yet." />
        ) : (
          <RunsBySeasonChart data={split.season_runs} />
        )}
      </Panel>
      <div className={styles.chartGrid}>
        <Panel title="Strike rate by phase" hint="Intent across the innings">
          {phaseHasData(split.phase_sr) ? (
            <PhaseBarsChart values={split.phase_sr} label="Strike rate" />
          ) : (
            <EmptyState title="No phase data" message="No phase records for this format yet." />
          )}
        </Panel>
        <Panel title="Dismissal mix" hint="Career dismissal types">
          {donutSlices.length === 0 ? (
            <EmptyState title="No dismissals recorded" message="No dismissal records for this format yet." />
          ) : (
            <>
              <DonutChart slices={donutSlices} />
              <DonutLegend slices={donutSlices} />
            </>
          )}
        </Panel>
      </div>
      <div className="stack-8">
        <SectionHeading as="h2" title="Recent batting" hint="Last five innings" />
        <DataTable
          columns={battingColumns}
          rows={split.recent}
          rowKey={(row, i) => `${row.date}-${row.opponent ?? ""}-${i}`}
          compact
          emptyTitle="No recent innings"
          emptyMessage="No batting innings in this format yet."
          ariaLabel="Recent batting innings"
        />
      </div>
    </div>
  );
}

function BowlingTab({ split, enabled }: { split: PlayerSplit; enabled: boolean }) {
  if (!enabled) {
    return <InfoNote>This player has no bowling sample in the selected format.</InfoNote>;
  }
  const donutSlices = toDonutSlices(split.wicket_types);
  return (
    <div className="stack-24">
      <Panel title="Wickets by season" hint="Season by season wicket output">
        {split.season_wickets.length === 0 ? (
          <EmptyState title="No season data" message="No bowling records for this format yet." />
        ) : (
          <WicketsBySeasonChart data={split.season_wickets} />
        )}
      </Panel>
      <div className={styles.chartGrid}>
        <Panel title="Economy by phase" hint="Lower is better">
          {phaseHasData(split.phase_econ) ? (
            <PhaseBarsChart values={split.phase_econ} label="Economy" />
          ) : (
            <EmptyState title="No phase data" message="No phase records for this format yet." />
          )}
        </Panel>
        <Panel title="Wicket types" hint="How wickets are taken">
          {donutSlices.length === 0 ? (
            <EmptyState title="No wickets recorded" message="No wicket records for this format yet." />
          ) : (
            <>
              <DonutChart slices={donutSlices} />
              <DonutLegend slices={donutSlices} />
            </>
          )}
        </Panel>
      </div>
      <div className="stack-8">
        <SectionHeading as="h2" title="Recent bowling" hint="Last five spells" />
        <DataTable
          columns={bowlingColumns}
          rows={split.recent_bowling}
          rowKey={(row, i) => `${row.date}-${row.opponent ?? ""}-${i}`}
          compact
          emptyTitle="No recent spells"
          emptyMessage="No bowling spells in this format yet."
          ariaLabel="Recent bowling spells"
        />
      </div>
    </div>
  );
}

function FieldingTab({ split }: { split: PlayerSplit }) {
  return (
    <div className="stack-16">
      <SectionHeading as="h2" title="Fielding" hint="Career fielding contribution" />
      <div className={styles.kpiGridAuto}>
        {[
          { label: "Catches", value: fmtInt(toInt(split.catches)), helper: split.format, accent: "cyan" as const },
          { label: "Stumpings", value: fmtInt(toInt(split.stumpings)), helper: split.format },
          { label: "Run outs", value: fmtInt(toInt(split.run_outs)), helper: split.format },
          { label: "Matches", value: fmtInt(toInt(split.matches)), helper: split.format },
          { label: "Innings", value: fmtInt(toInt(split.innings)), helper: split.format },
        ].map((item) => (
          <StatCard key={item.label} {...item} primary={false} />
        ))}
      </div>
      <p className="caption-2 muted">
        Fielding credits are derived from Cricsheet wicket records; run out assists are tracked
        separately.
      </p>
    </div>
  );
}

function RecentTab({
  split,
  isBatting,
  isBowling,
}: {
  split: PlayerSplit;
  isBatting: boolean;
  isBowling: boolean;
}) {
  if (!isBatting && !isBowling) {
    return <InfoNote>No recent batting or bowling sample in the selected format.</InfoNote>;
  }
  const battingRows = battingFormRows(split.recent);
  const bowlingRows = bowlingFormRows(split.recent_bowling);
  return (
    <div className="stack-24">
      {isBatting ? (
        <section className="stack-8" aria-label="Recent batting">
          <SectionHeading as="h2" title="Recent batting" hint="Last five innings" />
          {battingRows.length === 0 ? (
            <EmptyState title="No recent innings" message="No batting innings in this format yet." />
          ) : (
            <Panel title="Recent scores" hint="Gold = win, pink = loss">
              <RecentFormChart rows={battingRows} mode="batting" />
            </Panel>
          )}
          <DataTable
            columns={battingColumns}
            rows={split.recent}
            rowKey={(row, i) => `${row.date}-${row.opponent ?? ""}-${i}`}
            compact
            emptyTitle="No recent innings"
            emptyMessage="No batting innings in this format yet."
            ariaLabel="Recent batting innings"
          />
        </section>
      ) : null}
      {isBowling ? (
        <section className="stack-8" aria-label="Recent bowling">
          <SectionHeading as="h2" title="Recent bowling" hint="Last five spells" />
          {bowlingRows.length === 0 ? (
            <EmptyState title="No recent spells" message="No bowling spells in this format yet." />
          ) : (
            <Panel title="Recent wickets" hint="Gold = win, pink = loss">
              <RecentFormChart rows={bowlingRows} mode="bowling" />
            </Panel>
          )}
          <DataTable
            columns={bowlingColumns}
            rows={split.recent_bowling}
            rowKey={(row, i) => `${row.date}-${row.opponent ?? ""}-${i}`}
            compact
            emptyTitle="No recent spells"
            emptyMessage="No bowling spells in this format yet."
            ariaLabel="Recent bowling spells"
          />
        </section>
      ) : null}
    </div>
  );
}
