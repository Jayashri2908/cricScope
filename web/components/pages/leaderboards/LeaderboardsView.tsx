"use client";

/**
 * Leaderboards page.
 * URL state: optional ?metric=<Runs|Average|Strike rate|Wickets>.
 */

import { LeaderboardsSkeleton } from "@/components/pages/leaderboards/LeaderboardsSkeleton";
import { LocalDataGate } from "@/components/pages/player/LocalDataGate";
import { LinkButton } from "@/components/Button";
import { DataTable, type Column } from "@/components/DataTable";
import { EmptyState, ErrorState } from "@/components/States";
import { Panel } from "@/components/Panel";
import { PageHeader, SectionHeading } from "@/components/PageHeader";
import { PlayerAvatar } from "@/components/PlayerAvatar";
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
  const podium = (rows ?? []).slice(0, 3);
  const values = (rows ?? []).map((row) => row.value);
  const median =
    values.length > 0 ? [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] : null;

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
      ) : rows.length === 0 || !leader ? (
        <Panel>
          <EmptyState
            title="No players on this board"
            message="No careers clear the sample threshold for this metric yet. Pick another metric, or reload once the database finishes loading."
            icon={<ChartBar size={20} weight="duotone" aria-hidden />}
          />
        </Panel>
      ) : (
        <>
          <section className="stack-12" aria-label={`${spec.label} podium`}>
            <SectionHeading
              as="h2"
              title="Podium"
              hint={`Top three by career ${spec.label.toLowerCase()} · all T20s`}
            />
            <ol className={styles.podium}>
              {podium.map((row, index) => (
                <li key={row.id}>
                  <Link
                    href={`/player?player=${row.id}`}
                    className={styles.podiumLink}
                    aria-label={`Number ${index + 1}: ${row.name}, ${fmtMetric(row.value, metric)} ${spec.label.toLowerCase()}`}
                  >
                    <Panel
                      as="article"
                      tone={index === 0 ? "focal" : "default"}
                      className={styles.podiumCard}
                    >
                      <div className={styles.podiumTop}>
                        <span className={styles.podiumRank}>
                          {index === 0 ? (
                            <span className={styles.podiumCrown} aria-hidden="true">
                              <Crown size={14} weight="fill" />
                            </span>
                          ) : null}
                          No. {index + 1}
                        </span>
                        <span className="caption-4 faint">{row.country ?? row.team ?? "All T20s"}</span>
                      </div>
                      <div className={styles.podiumIdentity}>
                        <PlayerAvatar name={row.name} size="lg" />
                        <span className={styles.podiumText}>
                          <span className={styles.podiumName}>{row.name}</span>
                          <span className={styles.podiumMeta}>{row.team ?? "Cricsheet career"}</span>
                        </span>
                      </div>
                      <div className={styles.podiumValueRow}>
                        <span className={index === 0 ? styles.podiumValueLead : styles.podiumValue}>
                          {fmtMetric(row.value, metric)}
                        </span>
                        <span className={styles.podiumUnit}>{spec.label}</span>
                        {index > 0 ? (
                          <span className={styles.podiumGap}>
                            {metric === "Runs" || metric === "Wickets"
                              ? `−${fmtInt(leader.value - row.value)}`
                              : `−${fmtDec(toFloat(leader.value - row.value))}`}{" "}
                            vs No. 1
                          </span>
                        ) : (
                          <span className={styles.podiumGap}>Leads the board</span>
                        )}
                      </div>
                    </Panel>
                  </Link>
                </li>
              ))}
            </ol>
          </section>

          <Panel
            title={`Complete top ${rows.length}`}
            hint={`Career ${spec.label.toLowerCase()} · all T20s · median ${median !== null ? fmtMetric(median, metric) : "—"}`}
          >
            <DataTable
              columns={columns}
              rows={rows}
              rowKey={(row) => row.id}
              compact
              ariaLabel="Leaderboard table"
            />
          </Panel>

          <section className="stack-8" aria-label="Open a profile">
            <SectionHeading
              as="h2"
              title="Open a profile"
              hint="Jump from the leaderboard into a full player view"
            />
            <div className={styles.openRow}>
              <Select
                label="Player"
                id="leaderboard-player"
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
    </div>
  );
}
