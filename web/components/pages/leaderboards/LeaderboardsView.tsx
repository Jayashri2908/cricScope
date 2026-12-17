"use client";

/**
 * Leaderboards — parity with app/views/2_Leaderboards.py.
 * URL state: optional ?metric=<Runs|Average|Strike rate|Wickets>.
 */

import { LeaderboardChart } from "@/components/pages/leaderboards/LeaderboardChart";
import { LeaderboardsSkeleton } from "@/components/pages/leaderboards/LeaderboardsSkeleton";
import { LocalDataGate } from "@/components/pages/player/LocalDataGate";
import { LinkButton } from "@/components/Button";
import { DataTable, type Column } from "@/components/DataTable";
import { EmptyState, ErrorState } from "@/components/States";
import { KpiGrid, type StatCardProps } from "@/components/Kpi";
import { Panel } from "@/components/Panel";
import { PageHeader, SectionHeading } from "@/components/PageHeader";
import { SegmentedControl } from "@/components/SegmentedControl";
import { Select } from "@/components/Select";
import { useData } from "@/components/hooks";
import { LEADERBOARD_METRICS } from "@/lib/constants";
import { getLeaderboard, toFloat } from "@/lib/data";
import { fmtDec, fmtInt } from "@/lib/format";
import type { LeaderboardRow } from "@/lib/types";
import { ChartBar, Crown } from "@phosphor-icons/react/dist/ssr";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import styles from "./leaderboards.module.css";

const METRIC_KEYS = Object.keys(LEADERBOARD_METRICS);

function isMetric(value: string | null): value is keyof typeof LEADERBOARD_METRICS {
  return value !== null && METRIC_KEYS.includes(value);
}

/** Runs and Wickets are whole numbers; Average and Strike rate one decimal. */
function fmtMetric(value: number, metric: string): string {
  return metric === "Runs" || metric === "Wickets" ? fmtInt(value) : fmtDec(toFloat(value));
}

export function LeaderboardsView() {
  return (
    <LocalDataGate>
      <LeaderboardsInner />
    </LocalDataGate>
  );
}

function LeaderboardsInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const metricParam = searchParams.get("metric");
  const metric = isMetric(metricParam) ? metricParam : "Runs";
  const spec = LEADERBOARD_METRICS[metric];

  const setParams = useCallback(
    (mutate: (params: URLSearchParams) => void) => {
      const params = new URLSearchParams(searchParams.toString());
      mutate(params);
      const qs = params.toString();
      router.replace(qs ? `/leaderboards?${qs}` : "/leaderboards", { scroll: false });
    },
    [router, searchParams]
  );

  const changeMetric = useCallback(
    (value: string) => {
      setParams((params) => {
        if (value === "Runs") params.delete("metric");
        else params.set("metric", value);
      });
    },
    [setParams]
  );

  const load = useCallback(() => getLeaderboard(metric, 10), [metric]);
  const { data: rows, loading, error, reload } = useData(load, [metric]);

  const [openId, setOpenId] = useState("");
  useEffect(() => {
    setOpenId(rows && rows.length > 0 ? rows[0].id : "");
  }, [rows]);

  const leader = rows && rows.length > 0 ? rows[0] : null;
  const values = (rows ?? []).map((row) => row.value);
  const median =
    values.length > 0 ? [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] : null;

  const kpis: StatCardProps[] = [
    { label: "Metric", value: spec.label, helper: "selected", accent: "cyan" },
    {
      label: "Leader",
      value: leader ? leader.name : "—",
      helper: leader ? leader.team ?? "—" : "no data",
    },
    {
      label: "Top value",
      value: leader ? fmtMetric(leader.value, metric) : "—",
      helper: "career",
    },
    { label: "Cohort", value: fmtInt(rows?.length ?? 0), helper: "players shown" },
    { label: "Median", value: median !== null ? fmtMetric(median, metric) : "—", helper: "of shown values" },
  ];

  const columns: Column<LeaderboardRow>[] = [
    {
      key: "rank",
      header: "#",
      align: "right",
      render: (row) => {
        const index = (rows ?? []).findIndex((r) => r.id === row.id) + 1;
        return <span className="faint num">{index}</span>;
      },
    },
    {
      key: "name",
      header: "Player",
      render: (row) => (
        <Link href={`/player?player=${row.id}`} className={styles.playerLink}>
          {row.name}
        </Link>
      ),
    },
    {
      key: "country",
      header: "Country",
      render: (row) => <span className="muted">{row.country ?? "—"}</span>,
    },
    {
      key: "value",
      header: spec.label,
      align: "right",
      render: (row) => <strong className="num">{fmtMetric(row.value, metric)}</strong>,
    },
  ];

  return (
    <div className="container section-tight stack-24">
      <PageHeader
        eyebrow={<span className="eyebrow">Leaderboards · all T20s</span>}
        title="Who leads the T20 game?"
        subtitle="Career leaderboards across all men's T20 internationals and five franchise leagues. Switch between runs, average, strike rate and wickets; thresholds keep small samples off the board."
      />

      <section className="stack-8" aria-label="Metric">
        <span className="caption-3 muted">Metric</span>
        <div>
          <SegmentedControl
            value={metric}
            onChange={changeMetric}
            options={METRIC_KEYS.map((key) => ({ value: key, label: key }))}
            ariaLabel="Leaderboard metric"
          />
        </div>
      </section>

      {error ? (
        <ErrorState
          title="The leaderboard could not be loaded"
          message="We couldn't read the career table from the database. Try again in a moment."
          onRetry={reload}
        />
      ) : loading || !rows ? (
        <LeaderboardsSkeleton />
      ) : (
        <>
          <section aria-label="Leaderboard summary">
            <KpiGrid items={kpis} />
          </section>

          {rows.length === 0 ? (
            <Panel>
              <EmptyState
                title="No players on this board"
                message="No careers clear the sample threshold for this metric yet. Pick another metric, or reload once the database finishes loading."
                icon={<ChartBar size={20} weight="duotone" aria-hidden />}
              />
            </Panel>
          ) : (
            <>
              <div className={styles.split}>
                <Panel title={`${spec.label} leaders`} hint="All T20s · top 10">
                  <LeaderboardChart rows={rows} label={spec.label} format={(v) => fmtMetric(v, metric)} />
                </Panel>
                <Panel title="Table" hint="Top 10">
                  <DataTable
                    columns={columns}
                    rows={rows}
                    rowKey={(row) => row.id}
                    compact
                    ariaLabel="Leaderboard table"
                  />
                </Panel>
              </div>

              <section className="stack-8" aria-label="Open a profile">
                <SectionHeading
                  as="h2"
                  title="Open a profile"
                  hint="Jump from the leaderboard into a full player view"
                />
                <div className={styles.openRow}>
                  <Select
                    value={openId}
                    onChange={setOpenId}
                    options={rows.map((row) => ({ value: row.id, label: row.name }))}
                  />
                  <LinkButton
                    href={`/player?player=${openId || (rows[0]?.id ?? "")}`}
                    variant="primary"
                    size="md"
                  >
                    <Crown size={16} weight="bold" aria-hidden />
                    Open profile
                  </LinkButton>
                </div>
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
