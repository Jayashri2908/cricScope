"use client";

/**
 * Overview signal cards — three computed at-a-glance reads.
 * Every number comes from the selected PlayerSplit scope or getPlayerForm;
 * formulas are documented in docs/data_dictionary.md.
 */

import { Badge, type Tone } from "@/components/Badge";
import { useData } from "@/components/hooks";
import { Panel } from "@/components/Panel";
import { Skeleton } from "@/components/States";
import { getPlayerForm } from "@/lib/data";
import { fmtDec, fmtInt } from "@/lib/format";
import type { PlayerForm, PlayerSplit } from "@/lib/types";
import { Question } from "@phosphor-icons/react/dist/ssr";
import { useEffect, useRef, useState } from "react";
import styles from "./player.module.css";

export type SignalMode = "batting" | "bowling";
export type SignalPhase = "Powerplay" | "Middle" | "Death";

/** Editorial phase benchmarks shared with the Overview phase radar. */
export const PHASE_BENCHMARKS: Record<SignalMode, Record<SignalPhase, number>> = {
  batting: { Powerplay: 130, Middle: 130, Death: 150 },
  bowling: { Powerplay: 7.5, Middle: 7.5, Death: 8.5 },
};

const PHASES: SignalPhase[] = ["Powerplay", "Middle", "Death"];

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Use the batting signal for batters and allrounders with a batting sample;
 * fall back to bowling when that is the only sample in the current scope. */
export function pickSignalMode(
  isBatting: boolean,
  isBowling: boolean,
  form: PlayerForm | null
): SignalMode {
  if (form) {
    if (isBatting && form.batting.length > 0) return "batting";
    if (isBowling && form.bowling.length > 0) return "bowling";
  }
  return isBatting ? "batting" : "bowling";
}

export type FormPulseSignal = {
  score: number;
  tone: Tone;
  headline: string;
  detail: string;
};

export function formPulseSignal(form: PlayerForm, mode: SignalMode): FormPulseSignal | null {
  if (mode === "batting") {
    const all = form.batting;
    const recent = all.slice(-10);
    if (recent.length === 0) return null;
    const n = recent.length;
    const runs = recent.reduce((sum, row) => sum + row.runs, 0);
    const balls = recent.reduce((sum, row) => sum + row.balls, 0);
    const recentAvg = runs / n;
    const recentSr = balls > 0 ? (100 * runs) / balls : 0;
    const careerInnings = all.length;
    const careerRuns = all.reduce((sum, row) => sum + row.runs, 0);
    const careerBalls = all.reduce((sum, row) => sum + row.balls, 0);
    const careerAvg = careerRuns / Math.max(careerInnings, 1);
    const careerSr = careerBalls > 0 ? (100 * careerRuns) / careerBalls : recentSr;

    const volumeScore =
      50 + 50 * clamp((recentAvg - careerAvg) / Math.max(careerAvg, 1), -1, 1);
    const rateScore =
      balls > 0
        ? 50 + 50 * clamp((recentSr - careerSr) / Math.max(careerSr, 1), -1, 1)
        : 50;
    const score = Math.round(clamp(0.6 * volumeScore + 0.4 * rateScore, 0, 100));
    const tone: Tone = score >= 60 ? "lime" : score <= 40 ? "pink" : "amber";
    return {
      score,
      tone,
      headline: score >= 60 ? "Above career pace" : score <= 40 ? "Below career pace" : "Around career pace",
      detail: `Last ${n}: ${fmtDec(recentAvg, 1)} runs/inn · SR ${fmtDec(recentSr, 1)} · career ${fmtDec(careerAvg, 1)} / ${fmtDec(careerSr, 1)}`,
    };
  }

  const all = form.bowling;
  const recent = all.slice(-10);
  if (recent.length === 0) return null;
  const n = recent.length;
  const wickets = recent.reduce((sum, row) => sum + row.wickets, 0);
  const runsConceded = recent.reduce((sum, row) => sum + row.runs_conceded, 0);
  const legalBalls = recent.reduce((sum, row) => sum + row.legal_balls, 0);
  const recentWkts = wickets / n;
  const recentEcon = legalBalls > 0 ? (6 * runsConceded) / legalBalls : 0;
  const careerSpells = all.length;
  const careerWickets = all.reduce((sum, row) => sum + row.wickets, 0);
  const careerRunsConceded = all.reduce((sum, row) => sum + row.runs_conceded, 0);
  const careerLegalBalls = all.reduce((sum, row) => sum + row.legal_balls, 0);
  const careerWkts = careerWickets / Math.max(careerSpells, 1);
  const careerEcon =
    careerLegalBalls > 0 ? (6 * careerRunsConceded) / careerLegalBalls : recentEcon;

  const volumeScore =
    50 + 50 * clamp((recentWkts - careerWkts) / Math.max(careerWkts, 0.5), -1, 1);
  const rateScore =
    legalBalls > 0
      ? 50 - 50 * clamp((recentEcon - careerEcon) / Math.max(careerEcon, 1), -1, 1)
      : 50;
  const score = Math.round(clamp(0.6 * volumeScore + 0.4 * rateScore, 0, 100));
  const tone: Tone = score >= 60 ? "lime" : score <= 40 ? "pink" : "amber";
  return {
    score,
    tone,
    headline: score >= 60 ? "Above career pace" : score <= 40 ? "Below career pace" : "Around career pace",
    detail: `Last ${n}: ${fmtDec(recentWkts, 2)} wkts/spell · Econ ${fmtDec(recentEcon, 2)} · career ${fmtDec(careerWkts, 2)} / ${fmtDec(careerEcon, 2)}`,
  };
}

export type MilestoneSignal = {
  mode: SignalMode;
  total: number;
  next: number;
  previous: number;
  remaining: number;
  progress: number;
  unit: string;
  badge: string;
  detail: string;
};

export function milestoneSignal(split: PlayerSplit, mode: SignalMode): MilestoneSignal {
  const step = mode === "batting" ? 1000 : 25;
  const total = mode === "batting" ? split.runs : split.wickets;
  const next = (Math.floor(total / step) + 1) * step;
  const previous = next - step;
  const remaining = next - total;
  const progress = clamp((total - previous) / step, 0, 1) * 100;
  const unit = mode === "batting" ? "runs" : "wickets";
  return {
    mode,
    total,
    next,
    previous,
    remaining,
    progress,
    unit,
    badge: mode === "batting" ? `Next ${fmtInt(next)} runs` : `Next ${fmtInt(next)} wickets`,
    detail: `${fmtInt(total)} ${unit} in ${split.format} · ${fmtInt(remaining)} to go`,
  };
}

export type PhaseEdgeSignal = {
  mode: SignalMode;
  phase: SignalPhase;
  value: number;
  benchmark: number;
  delta: number;
  valueLabel: string;
  benchmarkLabel: string;
  deltaLabel: string;
  valuePct: number;
  benchmarkPct: number;
  positive: boolean;
};

export function phaseEdgeSignal(split: PlayerSplit, mode: SignalMode): PhaseEdgeSignal | null {
  const values = mode === "batting" ? split.phase_sr : split.phase_econ;
  const benchmark = PHASE_BENCHMARKS[mode];
  const available = PHASES.filter((phase) => values[phase] > 0);
  if (available.length === 0) return null;

  // Positive delta always means better than benchmark: higher SR or lower economy.
  const best = available
    .map((phase) => {
      const value = values[phase];
      const bench = benchmark[phase];
      const delta = mode === "batting" ? value - bench : bench - value;
      return { phase, value, bench, delta };
    })
    .sort((a, b) => b.delta - a.delta)[0];

  const digits = mode === "batting" ? 1 : 2;
  const scaleMax = Math.max(best.value, best.bench, 0.1) * 1.25;
  const deltaLabel = `${best.delta >= 0 ? "+" : ""}${fmtDec(best.delta, digits)}`;
  return {
    mode,
    phase: best.phase,
    value: best.value,
    benchmark: best.bench,
    delta: best.delta,
    valueLabel: fmtDec(best.value, digits),
    benchmarkLabel: fmtDec(best.bench, digits),
    deltaLabel,
    valuePct: clamp((best.value / scaleMax) * 100, 0, 100),
    benchmarkPct: clamp((best.bench / scaleMax) * 100, 0, 100),
    positive: best.delta >= 0,
  };
}

/* ------------------------------------------------------------------ */
/* Info popover                                                        */
/* ------------------------------------------------------------------ */

function SignalTip({ label, children }: { label: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <span className={styles.tipWrap} ref={wrapRef}>
      <button
        type="button"
        className={styles.tipButton}
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <Question size={13} weight="bold" aria-hidden />
      </button>
      {open ? (
        <span role="tooltip" className={styles.tipPop}>
          {children}
        </span>
      ) : null}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Cards                                                               */
/* ------------------------------------------------------------------ */

export type SignalCardsProps = {
  playerId: string;
  formatName: string;
  includeSuperOver: boolean;
  split: PlayerSplit;
  isBatting: boolean;
  isBowling: boolean;
};

export function SignalCardsSkeleton() {
  return (
    <div
      className={styles.signalGrid}
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label="Loading form signals"
    >
      <span className="sr-only">Loading form signals…</span>
      {[0, 1, 2].map((i) => (
        <div className={`panel ${styles.signalCard}`} key={i}>
          <Skeleton className="skeleton-text" style={{ width: "38%", height: 12 }} />
          <Skeleton style={{ width: "42%", height: 42, marginTop: 6 }} />
          <Skeleton style={{ width: "56%", height: 22, borderRadius: 999, marginTop: 8 }} />
          <Skeleton className="skeleton-text" style={{ width: "94%", marginTop: 8 }} />
          <Skeleton className="skeleton-text" style={{ width: "68%" }} />
          <div style={{ marginTop: "auto", paddingTop: 12 }}>
            <Skeleton style={{ width: "100%", height: 6, borderRadius: 999 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SignalCards({
  playerId,
  formatName,
  includeSuperOver,
  split,
  isBatting,
  isBowling,
}: SignalCardsProps) {
  const { data: form, loading, error } = useData(
    () => getPlayerForm(playerId, formatName, includeSuperOver),
    [playerId, formatName, includeSuperOver]
  );

  if (loading) return <SignalCardsSkeleton />;

  const mode = pickSignalMode(isBatting, isBowling, form);
  const pulse = form ? formPulseSignal(form, mode) : null;
  const milestone = milestoneSignal(split, mode);
  const edge = phaseEdgeSignal(split, mode);
  const phaseName = mode === "batting" ? "strike rate" : "economy";

  return (
    <div className={styles.signalGrid}>
      {/* Form pulse */}
      <Panel className={styles.signalCard} aria-label="Form pulse">
        <div className={styles.signalHead}>
          <span className={styles.signalLabel}>Form pulse</span>
          <SignalTip label="How form pulse is calculated">
            Average of volume (60%) and rate (40%), each scored 50 + 50 × the capped gap from the
            career baseline. Batting uses runs/innings and strike rate over the last 10 innings
            against every batting innings in scope; bowling uses wickets/spell and economy (lower
            is better) over the last 10 spells against every spell in scope. Clamped to 0–100. 60+
            is above career pace, 40 or below is below.
          </SignalTip>
        </div>
        <div className={styles.signalValueRow}>
          <span className={styles.signalValue}>{pulse ? pulse.score : "—"}</span>
          {pulse ? <span className={styles.signalUnit}>/ 100</span> : null}
        </div>
        <div className={styles.signalBadgeRow}>
          {pulse ? (
            <Badge tone={pulse.tone}>{pulse.headline}</Badge>
          ) : (
            <Badge tone="neutral">No recent sample</Badge>
          )}
        </div>
        <p className={styles.signalDetail}>
          {pulse
            ? pulse.detail
            : error
              ? "Recent form couldn't be loaded; milestone and phase signals still use career splits."
              : "No recent batting or bowling sample in this format."}
        </p>
        <div className={styles.signalBarBlock}>
          <div className={styles.signalBarTrack}>
            <span className={styles.signalBarFill} style={{ width: `${pulse?.score ?? 0}%` }} />
            <span className={styles.signalBarMid} aria-hidden />
          </div>
          <div className={styles.signalScale}>
            <span>0</span>
            <span>50</span>
            <span>100</span>
          </div>
        </div>
      </Panel>

      {/* Milestone watch */}
      <Panel className={styles.signalCard} aria-label="Milestone watch">
        <div className={styles.signalHead}>
          <span className={styles.signalLabel}>Milestone watch</span>
          <SignalTip label="How milestone watch is calculated">
            Next boundary after the current {mode === "batting" ? "run" : "wicket"} total in the
            selected format and Super Over scope: every 1,000 runs or every 25 wickets. The bar
            fills from the previous boundary to the next one.
          </SignalTip>
        </div>
        <div className={styles.signalValueRow}>
          <span className={styles.signalValue}>{fmtInt(milestone.remaining)}</span>
          <span className={styles.signalUnit}>{milestone.unit} to go</span>
        </div>
        <div className={styles.signalBadgeRow}>
          <Badge tone="cyan">{milestone.badge}</Badge>
        </div>
        <p className={styles.signalDetail}>{milestone.detail}</p>
        <div className={styles.signalBarBlock}>
          <div className={styles.signalBarTrack}>
            <span
              className={`${styles.signalBarFill} ${styles.signalBarFillMilestone}`}
              style={{ width: `${milestone.progress}%` }}
            />
            <span
              className={styles.milestoneMarker}
              style={{ left: `${milestone.progress}%` }}
              aria-hidden
            />
          </div>
          <div className={styles.signalScale}>
            <span>{fmtInt(milestone.previous)}</span>
            <span>{fmtInt(milestone.next)}</span>
          </div>
        </div>
      </Panel>

      {/* Phase edge */}
      <Panel className={styles.signalCard} aria-label="Phase edge">
        <div className={styles.signalHead}>
          <span className={styles.signalLabel}>Phase edge</span>
          <SignalTip label="How phase edge is calculated">
            Best phase by edge over the benchmark used by the phase radar. Batting benchmarks
            are {PHASE_BENCHMARKS.batting.Powerplay} SR (powerplay),{" "}
            {PHASE_BENCHMARKS.batting.Middle} (middle) and {PHASE_BENCHMARKS.batting.Death}{" "}
            (death); bowling benchmarks are {PHASE_BENCHMARKS.bowling.Powerplay} economy
            (powerplay), {PHASE_BENCHMARKS.bowling.Middle} (middle) and{" "}
            {PHASE_BENCHMARKS.bowling.Death} (death). Batting edge = SR − benchmark; bowling
            edge = benchmark − economy, so lower economy is better.
          </SignalTip>
        </div>
        <div className={styles.signalValueRow}>
          <span className={styles.signalValue}>{edge ? edge.valueLabel : "—"}</span>
          {edge ? <span className={styles.signalUnit}>{mode === "batting" ? "SR" : "econ"}</span> : null}
        </div>
        <div className={styles.signalBadgeRow}>
          {edge ? (
            <>
              <Badge tone="neutral">{edge.phase}</Badge>
              <Badge tone={edge.positive ? "lime" : "pink"}>
                {edge.deltaLabel} vs benchmark
              </Badge>
            </>
          ) : (
            <Badge tone="neutral">No phase sample</Badge>
          )}
        </div>
        <p className={styles.signalDetail}>
          {edge
            ? `${edge.phase} ${phaseName} vs ${edge.benchmarkLabel} benchmark${mode === "bowling" ? " · lower is better" : ""}`
            : `No phase ${phaseName} sample for this player in ${formatName}.`}
        </p>
        <div className={styles.signalBarBlock}>
          <div className={styles.signalBarTrack}>
            <span
              className={styles.signalBarFill}
              style={{ width: `${edge ? edge.valuePct : 0}%` }}
            />
            {edge ? (
              <span
                className={styles.phaseBenchmarkMarker}
                style={{ left: `${edge.benchmarkPct}%` }}
                aria-hidden
              />
            ) : null}
          </div>
          <div className={styles.signalScale}>
            <span>0</span>
            <span>Benchmark {edge ? edge.benchmarkLabel : "—"}</span>
          </div>
        </div>
      </Panel>
    </div>
  );
}
