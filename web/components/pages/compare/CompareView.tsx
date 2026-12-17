"use client";

/**
 * Compare players — parity with app/views/3_Compare.py.
 * URL state: optional ?players=<id1,id2,id3> and ?format=<FormatName>.
 * Up to three players, group-indexed radar, head to head table, cards.
 */

import {
  COMPARE_CATEGORIES,
  CompareRadar,
  indexedSeries,
  type IndexedSeries,
} from "@/components/pages/compare/CompareRadar";
import { CompareSkeleton } from "@/components/pages/compare/CompareSkeleton";
import { PlayerMultiSelect } from "@/components/pages/compare/PlayerMultiSelect";
import { LocalDataGate } from "@/components/pages/player/LocalDataGate";
import { LinkButton } from "@/components/Button";
import { ArrowUpRight, Users } from "@phosphor-icons/react/dist/ssr";
import { DataTable, type Column } from "@/components/DataTable";
import { EmptyState, ErrorState } from "@/components/States";
import { KpiGrid, type StatCardProps } from "@/components/Kpi";
import { Panel } from "@/components/Panel";
import { PageHeader, SectionHeading } from "@/components/PageHeader";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { SegmentedControl } from "@/components/SegmentedControl";
import { useData } from "@/components/hooks";
import { FORMATS, type FormatName } from "@/lib/constants";
import { getPlayer, getPlayerSplit, listPlayers, toFloat, toInt } from "@/lib/data";
import { fmtDec, fmtInt } from "@/lib/format";
import type { PlayerProfile, PlayerSplit, PlayerSummary } from "@/lib/types";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import styles from "./compare.module.css";

const MAX_PLAYERS = 3;
const DEFAULT_IDS = ["ba607b88", "740742ef", "462411b3"];

function isFormatName(value: string | null): value is FormatName {
  return value !== null && (FORMATS as readonly string[]).includes(value);
}

/** "Virat Kohli" → "Kohli" (mirrors _surname in the Streamlit view). */
function surname(name: string): string {
  const parts = String(name).trim().split(/\s+/);
  return parts.length > 0 ? parts[parts.length - 1] : String(name);
}

export function CompareView() {
  return (
    <LocalDataGate>
      <CompareInner />
    </LocalDataGate>
  );
}

function CompareInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const playersParam = searchParams.get("players");
  const formatParam = searchParams.get("format");
  const format: FormatName = isFormatName(formatParam) ? formatParam : "All T20s";

  const setParams = useCallback(
    (mutate: (params: URLSearchParams) => void) => {
      const params = new URLSearchParams(searchParams.toString());
      mutate(params);
      const qs = params.toString();
      router.replace(qs ? `/compare?${qs}` : "/compare", { scroll: false });
    },
    [router, searchParams]
  );

  const changeFormat = useCallback(
    (value: string) => {
      setParams((params) => {
        if (value === "All T20s") params.delete("format");
        else params.set("format", value);
      });
    },
    [setParams]
  );

  // Top 250 option source.
  const loadPlayers = useCallback(() => listPlayers(), []);
  const {
    data: topPlayers,
    loading: topLoading,
    error: topError,
    reload: reloadTop,
  } = useData(loadPlayers, []);

  // Resolve the selection from the URL (or the defaults) once options exist.
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [initialized, setInitialized] = useState(false);

  const paramIds = useMemo(
    () =>
      playersParam
        ? playersParam
            .split(",")
            .map((id) => id.trim())
            .filter(Boolean)
            .slice(0, MAX_PLAYERS)
        : null,
    [playersParam]
  );

  useEffect(() => {
    if (initialized || !topPlayers) return;
    const available = new Set(topPlayers.map((p) => p.id));
    let ids: string[] = paramIds ?? [];
    if (ids.length === 0) {
      const defaults = DEFAULT_IDS.filter((id) => available.has(id)).slice(0, MAX_PLAYERS);
      ids = defaults.length > 0 ? defaults : topPlayers.slice(0, 2).map((p) => p.id);
    }
    setSelectedIds(ids);
    setInitialized(true);
  }, [initialized, topPlayers, paramIds]);

  // Keep local selection in step with browser back and forward.
  useEffect(() => {
    if (initialized && paramIds !== null) setSelectedIds(paramIds);
  }, [initialized, paramIds]);

  const changePlayers = useCallback(
    (ids: string[]) => {
      setSelectedIds(ids);
      setParams((params) => {
        if (ids.length === 0) params.delete("players");
        else params.set("players", ids.join(","));
      });
    },
    [setParams]
  );

  // Fetch every selected profile in parallel, then split per format.
  const idsKey = selectedIds.join(",");
  const loadProfiles = useCallback(async () => {
    if (selectedIds.length === 0) return [];
    const results = await Promise.all(
      selectedIds.map(async (id) => {
        const profile: PlayerProfile | null = await getPlayer(id);
        if (!profile) return null;
        return getPlayerSplit(profile, format);
      })
    );
    return results.filter((p): p is PlayerSplit => p !== null);
  }, [idsKey, format]); // eslint-disable-line react-hooks/exhaustive-deps
  const {
    data: profiles,
    loading: profilesLoading,
    error: profilesError,
    reload: reloadProfiles,
  } = useData(loadProfiles, [idsKey, format]);

  const series: IndexedSeries[] = useMemo(
    () => (profiles && profiles.length > 0 ? indexedSeries(profiles) : []),
    [profiles]
  );

  const nameLookup = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of topPlayers ?? []) map[p.id] = p.name;
    for (const p of profiles ?? []) map[p.id] = p.name;
    return map;
  }, [topPlayers, profiles]);

  /* KPI strip ------------------------------------------------------ */
  const bestEconomy = (profiles ?? [])
    .filter((p) => toFloat(p.wickets) > 0 && toFloat(p.economy) > 0)
    .reduce<PlayerSplit | null>(
      (best, p) => (best === null || toFloat(p.economy) < toFloat(best.economy) ? p : best),
      null
    );

  const kpis: StatCardProps[] = profiles && profiles.length > 0
    ? [
        {
          label: "Players",
          value: fmtInt(profiles.length),
          helper: format,
          accent: "cyan",
        },
        {
          label: "Most runs",
          value: surname(
            profiles.reduce((a, b) => (toFloat(b.runs) > toFloat(a.runs) ? b : a)).name
          ),
          helper: `${fmtInt(toInt(Math.max(...profiles.map((p) => toFloat(p.runs)))))} runs`,
        },
        {
          label: "Best average",
          value: surname(
            profiles.reduce((a, b) => (toFloat(b.average) > toFloat(a.average) ? b : a)).name
          ),
          helper: fmtDec(Math.max(...profiles.map((p) => toFloat(p.average)))),
        },
        {
          label: "Most wickets",
          value: surname(
            profiles.reduce((a, b) => (toFloat(b.wickets) > toFloat(a.wickets) ? b : a)).name
          ),
          helper: `${fmtInt(toInt(Math.max(...profiles.map((p) => toFloat(p.wickets)))))} wickets`,
        },
        {
          label: "Best economy",
          value: bestEconomy ? surname(bestEconomy.name) : "—",
          helper: bestEconomy ? fmtDec(toFloat(bestEconomy.economy), 2) : "no wickets",
        },
      ]
    : [];

  /* Head to head table --------------------------------------------- */
  const best = useMemo(() => {
    const list = profiles ?? [];
    const bestOf = (pick: (p: PlayerSplit) => number) =>
      list.map(pick).reduce((a, b) => Math.max(a, b), -Infinity);
    const bowlers = list.filter((p) => toFloat(p.wickets) > 0 && toFloat(p.economy) > 0);
    return {
      matches: bestOf((p) => toFloat(p.matches)),
      runs: bestOf((p) => toFloat(p.runs)),
      average: bestOf((p) => toFloat(p.average)),
      sr: bestOf((p) => toFloat(p.strike_rate)),
      wickets: bestOf((p) => toFloat(p.wickets)),
      econ: bowlers.length
        ? bowlers.reduce((a, b) => (toFloat(b.economy) < toFloat(a.economy) ? b : a)).economy
        : null,
    };
  }, [profiles]);

  type H2HCol = Column<PlayerSplit>;
  const strong = (value: number, bestValue: number) =>
    profiles && profiles.length > 1 && value === bestValue ? styles.strongCell : undefined;

  const h2hColumns: H2HCol[] = [
    {
      key: "player",
      header: "Player",
      render: (row) => (
        <span className={styles.playerCell}>
          <span className="title-4">{row.name}</span>
          <span className="caption-4 faint">
            {row.country ?? "—"} · {row.role}
          </span>
        </span>
      ),
    },
    {
      key: "matches",
      header: "M",
      align: "right",
      render: (row) => (
        <span className={`num ${strong(toFloat(row.matches), best.matches) ?? ""}`.trim()}>
          {fmtInt(toInt(row.matches))}
        </span>
      ),
    },
    {
      key: "runs",
      header: "Runs",
      align: "right",
      render: (row) => (
        <span className={`num ${strong(toFloat(row.runs), best.runs) ?? ""}`.trim()}>
          {fmtInt(toInt(row.runs))}
        </span>
      ),
    },
    {
      key: "average",
      header: "Avg",
      align: "right",
      render: (row) => (
        <span className={`num ${strong(toFloat(row.average), best.average) ?? ""}`.trim()}>
          {fmtDec(toFloat(row.average))}
        </span>
      ),
    },
    {
      key: "strike_rate",
      header: "SR",
      align: "right",
      render: (row) => (
        <span className={`num ${strong(toFloat(row.strike_rate), best.sr) ?? ""}`.trim()}>
          {fmtDec(toFloat(row.strike_rate))}
        </span>
      ),
    },
    {
      key: "wickets",
      header: "Wkts",
      align: "right",
      render: (row) => (
        <span className={`num ${strong(toFloat(row.wickets), best.wickets) ?? ""}`.trim()}>
          {fmtInt(toInt(row.wickets))}
        </span>
      ),
    },
    {
      key: "economy",
      header: "Econ",
      align: "right",
      render: (row) =>
        best.econ !== null ? (
          <span className={`num ${strong(toFloat(row.economy), toFloat(best.econ)) ?? ""}`.trim()}>
            {fmtDec(toFloat(row.economy), 2)}
          </span>
        ) : (
          <span className="num">{fmtDec(toFloat(row.economy), 2)}</span>
        ),
    },
  ];

  /* Render ---------------------------------------------------------- */
  return (
    <div className="container section-tight stack-24">
      <PageHeader
        eyebrow={<span className="eyebrow">Compare · up to three players</span>}
        title="Put the careers side by side."
        subtitle="Pick up to three players and a format. The radar indexes each metric to the selected group, so a score of 100 is the group best; economy is inverted because lower is better."
      />

      <section className={styles.controlsRow} aria-label="Compare controls">
        {topError ? (
          <div className="stack-8" style={{ flex: "1 1 320px" }} role="alert">
            <p className="caption-2 muted">{topError}</p>
            <div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={reloadTop}>
                Reload the player list
              </button>
            </div>
          </div>
        ) : (
          <PlayerMultiSelect
            options={topPlayers ?? []}
            loading={topLoading}
            selectedIds={selectedIds}
            nameLookup={nameLookup}
            max={MAX_PLAYERS}
            onChange={changePlayers}
          />
        )}

        <div className="stack-8">
          <span className="caption-3 muted">Format</span>
          <div className={styles.segWrap}>
            <SegmentedControl
              value={format}
              onChange={changeFormat}
              options={FORMATS.map((f) => ({ value: f, label: f }))}
              ariaLabel="Format"
            />
          </div>
        </div>
      </section>

      {selectedIds.length === 0 ? (
        <Panel>
          <EmptyState
            title="Select at least one player"
            message="Pick up to three players from the search box above to build the comparison. These quick picks restore the default trio."
            icon={<Users size={20} weight="duotone" aria-hidden />}
            action={
              <div className={styles.suggestRow}>
                {(topPlayers ?? [])
                  .filter((p: PlayerSummary) => DEFAULT_IDS.includes(p.id))
                  .map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className="quick-link"
                      onClick={() => changePlayers([...selectedIds, p.id])}
                    >
                      <PlayerAvatar name={p.name} size="sm" />
                      Add {p.name}
                    </button>
                  ))}
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => changePlayers([])}>
                  Clear the selection
                </button>
              </div>
            }
          />
        </Panel>
      ) : profilesError ? (
        <ErrorState
          title="The comparison could not be loaded"
          message="We couldn't read the career records for these players. Try again in a moment."
          onRetry={reloadProfiles}
        />
      ) : profilesLoading || !profiles ? (
        <CompareSkeleton />
      ) : profiles.length === 0 ? (
        <Panel>
          <div role="alert">
            <ErrorState
              title="No profile data is available"
              message="None of the selected players matched the database. Remove them from the selection and search again."
              onRetry={reloadProfiles}
            />
          </div>
        </Panel>
      ) : (
        <>
          <section aria-label="Comparison summary">
            <KpiGrid items={kpis} />
          </section>

          <div className={styles.split}>
            <Panel title="Shape of the career" hint={`${format} · indexed to the selected group`}>
              <CompareRadar series={series} />
            </Panel>
            <Panel title="Head to head" hint={`${format} career totals`}>
              <DataTable
                columns={h2hColumns}
                rows={profiles}
                rowKey={(row) => row.id}
                compact
                ariaLabel="Head to head comparison"
              />
            </Panel>
          </div>

          <section className="stack-16" aria-label="Player cards">
            <SectionHeading
              as="h2"
              title="Player cards"
              hint="Open the full profile from any card"
            />
            <div className={styles.cards}>
              {profiles.map((profile) => (
                <article key={profile.id} className="panel stack-16">
                  <div className="row-8">
                    <PlayerAvatar name={profile.name} size="md" title={profile.name} />
                    <div className="stack-4 grow" style={{ minWidth: 0 }}>
                      <span className="title-2 clip-text">{profile.name}</span>
                      <span className="caption-4 faint clip-text">
                        {profile.country ?? "—"} · {profile.team ?? "—"}
                      </span>
                    </div>
                  </div>
                  <div>
                    {(
                      [
                        ["Matches", fmtInt(toInt(profile.matches))],
                        ["Runs", fmtInt(toInt(profile.runs))],
                        ["Average", fmtDec(toFloat(profile.average))],
                        ["Strike rate", fmtDec(toFloat(profile.strike_rate))],
                        ["Wickets", fmtInt(toInt(profile.wickets))],
                        ["Economy", fmtDec(toFloat(profile.economy), 2)],
                      ] as Array<[string, string]>
                    ).map(([label, value]) => (
                      <div key={label} className={styles.cardRow}>
                        <span className="caption-2 muted">{label}</span>
                        <span className="caption-3 num" style={{ color: "var(--text-1)" }}>
                          {value}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div>
                    <LinkButton href={`/player?player=${profile.id}`} variant="secondary" size="sm" style={{ width: "100%" }}>
                      Open profile
                      <ArrowUpRight size={14} weight="bold" aria-hidden />
                    </LinkButton>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Radar categories summary for screen reader users landing late. */}
          <p className={`caption-4 faint ${styles.srOnly === undefined ? "" : ""}`}>
            Radar categories: {COMPARE_CATEGORIES.join(", ")}.
          </p>
        </>
      )}
    </div>
  );
}
