"use client";

/**
 * Compare players page.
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
import { Panel } from "@/components/Panel";
import { PageHeader } from "@/components/PageHeader";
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

/** "Virat Kohli" → "Kohli" (surname only). */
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

  /* Group best by category (same splits as the radar and table) ------- */
  const groupLeaders = useMemo(() => {
    const list = profiles ?? [];
    if (list.length === 0) return [];
    const top = (pick: (p: PlayerSplit) => number) =>
      list.reduce((a, b) => (pick(b) > pick(a) ? b : a));
    const mostRuns = top((p) => toFloat(p.runs));
    const bestAverage = top((p) => toFloat(p.average));
    const bestSr = top((p) => toFloat(p.strike_rate));
    const mostWickets = top((p) => toFloat(p.wickets));
    const mostMatches = top((p) => toFloat(p.matches));
    const bowlers = list.filter((p) => toFloat(p.wickets) > 0 && toFloat(p.economy) > 0);
    const bestEcon = bowlers.length
      ? bowlers.reduce((a, b) => (toFloat(b.economy) < toFloat(a.economy) ? b : a))
      : null;
    return [
      { label: "Runs", name: mostRuns.name, value: fmtInt(toInt(mostRuns.runs)) },
      { label: "Average", name: bestAverage.name, value: fmtDec(toFloat(bestAverage.average)) },
      { label: "Strike rate", name: bestSr.name, value: fmtDec(toFloat(bestSr.strike_rate)) },
      { label: "Wickets", name: mostWickets.name, value: fmtInt(toInt(mostWickets.wickets)) },
      {
        label: "Economy",
        name: bestEcon ? bestEcon.name : "—",
        value: bestEcon ? fmtDec(toFloat(bestEcon.economy), 2) : "—",
      },
      { label: "Matches", name: mostMatches.name, value: fmtInt(toInt(mostMatches.matches)) },
    ];
  }, [profiles]);

  type DeltaRow = {
    key: string;
    label: string;
    better: "high" | "low";
    value: (row: PlayerSplit) => number;
    display: (value: number) => string;
  };

  const deltaRows: DeltaRow[] = [
    { key: "runs", label: "Runs", better: "high", value: (p) => toFloat(p.runs), display: fmtInt },
    {
      key: "average",
      label: "Average",
      better: "high",
      value: (p) => toFloat(p.average),
      display: (v) => fmtDec(v),
    },
    {
      key: "sr",
      label: "Strike rate",
      better: "high",
      value: (p) => toFloat(p.strike_rate),
      display: (v) => fmtDec(v),
    },
    {
      key: "wickets",
      label: "Wickets",
      better: "high",
      value: (p) => toFloat(p.wickets),
      display: fmtInt,
    },
    {
      key: "economy",
      label: "Economy",
      better: "low",
      value: (p) => toFloat(p.economy),
      display: (v) => fmtDec(v, 2),
    },
  ];

  const deltaBest = (row: DeltaRow): number | null => {
    if (row.key === "economy") return best.econ === null ? null : toFloat(best.econ);
    const values = (profiles ?? []).map(row.value);
    return values.length > 0 ? Math.max(...values) : null;
  };

  const deltaText = (row: DeltaRow, player: PlayerSplit, bestValue: number | null): string => {
    if (bestValue === null) return "—";
    const value = row.value(player);
    if (row.key === "economy" && value <= 0) return "—";
    const gap = row.better === "high" ? bestValue - value : value - bestValue;
    if (Math.abs(gap) < 0.0001) return "Best";
    const text = row.key === "runs" || row.key === "wickets" ? fmtInt(gap) : fmtDec(gap, row.key === "economy" ? 2 : 1);
    return `−${text}`;
  };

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
          <section className={styles.identities} aria-label="Compared players">
            {profiles.map((profile) => (
              <Panel as="article" key={profile.id} className={styles.identityCard}>
                <div className={styles.identityTop}>
                  <PlayerAvatar name={profile.name} size="lg" title={profile.name} />
                  <div className={styles.identityText}>
                    <h2 className={styles.identityName}>{profile.name}</h2>
                    <span className={styles.identityMeta}>
                      {[profile.country, profile.team].filter(Boolean).join(" · ") || "Cricsheet identity"}
                    </span>
                  </div>
                </div>
                <dl className={styles.identityStats}>
                  <div>
                    <dt>Runs</dt>
                    <dd className="num">{fmtInt(toInt(profile.runs))}</dd>
                  </div>
                  <div>
                    <dt>Strike rate</dt>
                    <dd className="num">{fmtDec(toFloat(profile.strike_rate))}</dd>
                  </div>
                  <div>
                    <dt>Wickets</dt>
                    <dd className="num">{fmtInt(toInt(profile.wickets))}</dd>
                  </div>
                </dl>
                <div className={styles.identityFoot}>
                  <span className={styles.identityRole}>{profile.role}</span>
                  <LinkButton href={`/player?player=${profile.id}`} variant="secondary" size="sm">
                    Open profile
                    <ArrowUpRight size={14} weight="bold" aria-hidden />
                  </LinkButton>
                </div>
              </Panel>
            ))}
          </section>

          <Panel title="Metric deltas" hint={`${format} · gap to the group best in each row`}>
            <div className={styles.deltaScroll}>
              <table className={styles.deltaTable}>
                <thead>
                  <tr>
                    <th scope="col">Metric</th>
                    {profiles.map((profile) => (
                      <th scope="col" key={profile.id}>
                        {surname(profile.name)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {deltaRows.map((row) => {
                    const bestValue = deltaBest(row);
                    return (
                      <tr key={row.key}>
                        <th scope="row">{row.label}</th>
                        {profiles.map((profile) => {
                          const value = row.value(profile);
                          const text = deltaText(row, profile, bestValue);
                          return (
                            <td key={profile.id}>
                              <span className={`num ${styles.deltaValue}`}>
                                {row.key === "economy" && value <= 0 ? "—" : row.display(value)}
                              </span>
                              <span
                                className={`num ${styles.deltaGap} ${
                                  text === "Best" ? styles.deltaBest : ""
                                }`}
                              >
                                {text}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>

          <div className={styles.split}>
            <Panel
              className={styles.splitPanel}
              title="Shape of the career"
              hint={`${format} · indexed to the selected group`}
            >
              <CompareRadar series={series} fill />
            </Panel>
            <Panel
              className={styles.splitPanel}
              title="Head to head"
              hint={`${format} career totals`}
            >
              <DataTable
                columns={h2hColumns}
                rows={profiles}
                rowKey={(row) => row.id}
                compact
                ariaLabel="Head to head comparison"
              />
              {groupLeaders.length > 0 ? (
                <div className={styles.groupBest}>
                  <span className="caption-3 muted">Group best in each category</span>
                  <dl className={styles.groupBestGrid}>
                    {groupLeaders.map((row) => (
                      <div key={row.label}>
                        <dt>{row.label}</dt>
                        <dd>
                          <span className={styles.groupBestName}>{row.name}</span>
                          <span className="num">{row.value}</span>
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ) : null}
            </Panel>
          </div>

          {/* Radar categories summary for screen reader users landing late. */}
          <p className={`caption-4 faint ${styles.srOnly === undefined ? "" : ""}`}>
            Radar categories: {COMPARE_CATEGORIES.join(", ")}.
          </p>
        </>
      )}
    </div>
  );
}
