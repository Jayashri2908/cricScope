"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import type { Theme } from "@/lib/theme";
import { useReducedMotion } from "../hooks";
import { useTheme } from "../theme";
import styles from "./field-lines.module.css";

const TAU = Math.PI * 2;
const DRAW_SECONDS = 1.8;
const BEAT = 2.9;

/* Delivery timeline inside one 2.9s beat. */
const RUNUP = 0.72;
const BOUNCE = 1.2;
const CONTACT = 1.55;
const REVEAL = CONTACT + 0.07;

/* Reduced-motion still frame: ball six of the over, just clearing the rope. */
const REDUCED_TIME = 4 * BEAT + 2.08;

type Outcome = "0" | "1" | "4" | "W" | "6";
const OUTCOMES: readonly Outcome[] = ["0", "1", "4", "W", "6", "1"];
const RUNS: Record<Outcome, number> = { "0": 0, "1": 1, "4": 4, "6": 6, W: 0 };

type UV = { u: number; v: number };

/* Field coordinates: u across the ground, v down the ground, both in
   ellipse-radius units; screen y is squashed by FIELD_K for a top-down view. */
const FIELD_K = 0.68;
const RELEASE_POINT: UV = { u: -0.025, v: -0.63 };
const BOUNCE_POINT: UV = { u: -0.02, v: 0.16 };
const STUMPS_POINT: UV = { u: 0, v: 0.565 };
const CONTACT_POINT: UV = { u: -0.08, v: 0.49 };
const BAT_PIVOT: UV = { u: -0.185, v: 0.545 };
const BATTER_STANCE: UV = { u: -0.31, v: 0.56 };
const NON_STRIKER_STANCE: UV = { u: 0.22, v: -0.56 };

const FIELDERS: readonly UV[] = [
  { u: 0.05, v: 0.86 }, // keeper
  { u: -0.3, v: 0.8 }, // slip
  { u: -0.64, v: 0.34 }, // point — dot-ball target
  { u: -0.6, v: -0.2 }, // cover — single target
  { u: -0.32, v: -0.62 }, // mid-off
  { u: 0.3, v: -0.62 }, // mid-on (chases the six)
  { u: 0.64, v: -0.2 }, // midwicket
  { u: 0.62, v: 0.42 }, // square leg (chases the four)
];
const POINT_FIELD = 2;
const COVER_FIELD = 3;
const SIX_CHASER = 5;
const FOUR_CHASER = 7;
const POLAR_FOUR = 0.62;
const POLAR_SIX = -0.82;

type Ink = (alpha: number) => string;

type FieldPalette = {
  outerGlow: string;
  outer: string;
  inner: string;
  pitchFill: string;
  pitchEdge: string;
  crease: string;
  lengthMark: string;
  fielder: string;
  fielderHalo: string;
  batter: string;
  nonStriker: string;
  bowler: string;
  bowlerHalo: string;
  ball: string;
  ballGlow: Ink;
  bat: string;
  batHandle: string;
  batEdge: string;
  stumps: string;
  bails: string;
  trail: Ink;
  runup: Ink;
  spark: Ink;
  boundaryFour: Ink;
  boundarySix: Ink;
  wicket: Ink;
  dust: Ink;
  sweep: Ink;
  headRing: Ink;
  headGlow: string;
  headDot: Ink;
};

/** Match-vignette inks tuned for each canvas: luminous on ink, inked on paper. */
const FIELD_PALETTES: Record<Theme, FieldPalette> = {
  dark: {
    outerGlow: "rgba(31, 107, 255, 0.15)",
    outer: "rgba(59, 130, 246, 0.88)",
    inner: "rgba(77, 159, 255, 0.34)",
    pitchFill: "rgba(31, 107, 255, 0.1)",
    pitchEdge: "rgba(77, 159, 255, 0.55)",
    crease: "rgba(125, 211, 252, 0.6)",
    lengthMark: "rgba(186, 230, 253, 0.48)",
    fielder: "rgba(125, 211, 252, 0.9)",
    fielderHalo: "rgba(95, 212, 255, 0.13)",
    batter: "#ffb454",
    nonStriker: "#7fb6ff",
    bowler: "#e0f2fe",
    bowlerHalo: "rgba(224, 242, 254, 0.14)",
    ball: "#ff9933",
    ballGlow: (a) => `rgba(255, 153, 51, ${a})`,
    bat: "#f3c983",
    batHandle: "rgba(224, 242, 254, 0.9)",
    batEdge: "rgba(120, 72, 10, 0.5)",
    stumps: "rgba(224, 242, 254, 0.86)",
    bails: "#ffb454",
    trail: (a) => `rgba(125, 211, 252, ${a})`,
    runup: (a) => `rgba(125, 211, 252, ${a})`,
    spark: (a) => `rgba(255, 214, 153, ${a})`,
    boundaryFour: (a) => `rgba(95, 212, 255, ${a})`,
    boundarySix: (a) => `rgba(250, 204, 21, ${a})`,
    wicket: (a) => `rgba(251, 113, 133, ${a})`,
    dust: (a) => `rgba(224, 242, 254, ${a})`,
    sweep: (a) => `rgba(125, 211, 252, ${a})`,
    headRing: (a) => `rgba(255, 183, 77, ${a})`,
    headGlow: "rgba(255, 153, 51, 0.8)",
    headDot: (a) => `rgba(255, 214, 153, ${a})`,
  },
  light: {
    outerGlow: "rgba(31, 95, 224, 0.08)",
    outer: "rgba(31, 95, 224, 0.8)",
    inner: "rgba(31, 95, 224, 0.3)",
    pitchFill: "rgba(31, 95, 224, 0.08)",
    pitchEdge: "rgba(31, 95, 224, 0.5)",
    crease: "rgba(14, 116, 144, 0.55)",
    lengthMark: "rgba(14, 116, 144, 0.45)",
    fielder: "rgba(14, 116, 144, 0.88)",
    fielderHalo: "rgba(14, 116, 144, 0.1)",
    batter: "#b45309",
    nonStriker: "#1d4ed8",
    bowler: "#1e1812",
    bowlerHalo: "rgba(30, 24, 18, 0.1)",
    ball: "#c2410c",
    ballGlow: (a) => `rgba(194, 65, 12, ${a})`,
    bat: "#b45309",
    batHandle: "rgba(30, 24, 18, 0.78)",
    batEdge: "rgba(72, 40, 4, 0.32)",
    stumps: "rgba(30, 24, 18, 0.82)",
    bails: "#b45309",
    trail: (a) => `rgba(14, 116, 144, ${a})`,
    runup: (a) => `rgba(14, 116, 144, ${a})`,
    spark: (a) => `rgba(180, 83, 9, ${a})`,
    boundaryFour: (a) => `rgba(14, 116, 144, ${a})`,
    boundarySix: (a) => `rgba(161, 98, 7, ${a})`,
    wicket: (a) => `rgba(190, 18, 60, ${a})`,
    dust: (a) => `rgba(72, 50, 20, ${a})`,
    sweep: (a) => `rgba(31, 95, 224, ${a})`,
    headRing: (a) => `rgba(194, 65, 12, ${a})`,
    headGlow: "rgba(217, 119, 6, 0.55)",
    headDot: (a) => `rgba(180, 83, 9, ${a})`,
  },
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const smooth = (t: number) => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};
const lerpUV = (a: UV, b: UV, t: number): UV => ({ u: lerp(a.u, b.u, t), v: lerp(a.v, b.v, t) });
const quadUV = (a: UV, c: UV, b: UV, t: number): UV => {
  const it = 1 - t;
  return {
    u: it * it * a.u + 2 * it * t * c.u + t * t * b.u,
    v: it * it * a.v + 2 * it * t * c.v + t * t * b.v,
  };
};
const polar = (theta: number, radius = 1): UV => ({ u: Math.cos(theta) * radius, v: Math.sin(theta) * radius });

/** Where a fielder is at beat-time `b`, including chases for the 0, 1, 4 and 6. */
function fielderPosition(index: number, b: number, outcome: Outcome): UV {
  const base = FIELDERS[index] ?? { u: 0, v: 0 };
  if (outcome === "0" && index === POINT_FIELD) {
    const g = smooth(clamp01((b - 1.15) / 0.7)) * 0.11;
    return lerpUV(base, { u: -0.34, v: 0.56 }, g);
  }
  if (outcome === "1" && index === COVER_FIELD) {
    const g = smooth(clamp01((b - 1.15) / 0.7)) * 0.11;
    return lerpUV(base, { u: -0.34, v: 0.1 }, g);
  }
  if (outcome === "4" && index === FOUR_CHASER) {
    return lerpUV(base, polar(POLAR_FOUR - 0.05, 0.95), smooth(clamp01((b - 1.5) / 0.52)));
  }
  if (outcome === "6" && index === SIX_CHASER) {
    return lerpUV(base, polar(POLAR_SIX + 0.1, 0.94), smooth(clamp01((b - 1.5) / 0.55)));
  }
  return base;
}

type HudState = {
  over: number;
  slot: number;
  revealed: boolean;
  chips: (Outcome | null)[];
  runs: number;
  wickets: number;
  key: string;
};

/** Scoreboard state for any moment in the looping over. */
function hudFor(t: number): HudState {
  const index = Math.max(0, Math.floor(t / BEAT));
  const over = Math.floor(index / 6) + 1;
  const slot = index % 6;
  const b = t - index * BEAT;
  const revealed = b >= REVEAL;
  const chips: (Outcome | null)[] = OUTCOMES.map((outcome, i) =>
    i < slot ? outcome : i === slot && revealed ? outcome : null,
  );
  let runs = 0;
  let wickets = 0;
  for (let o = 0; o < over - 1; o += 1) {
    runs += 12;
    wickets += 1;
  }
  for (let i = 0; i < slot; i += 1) {
    const outcome = OUTCOMES[i] ?? "0";
    if (outcome === "W") wickets += 1;
    else runs += RUNS[outcome];
  }
  if (revealed) {
    const outcome = OUTCOMES[slot] ?? "0";
    if (outcome === "W") wickets += 1;
    else runs += RUNS[outcome];
  }
  return {
    over,
    slot,
    revealed,
    chips,
    runs,
    wickets,
    key: `${over}|${slot}|${revealed}|${runs}|${wickets}`,
  };
}

type BallSample = { uv: UV; r: number; alpha: number };

/**
 * Home hero match vignette: a looping top-down over played out on canvas.
 *
 * Each 2.9s beat is one delivery: a bowler runs in, the ball bounces on a
 * length marker, the batter swings, and the outcome (0, 1, 4, W, 6, 1) is
 * played out on the field — a fielder collects, the rope flashes, or the
 * stumps break and bails fly. The HUD above the canvas ticks over in sync.
 *
 * One requestAnimationFrame loop; paused when offscreen or the tab is hidden.
 * Reduced motion renders a single composed still frame. Pointer movement adds
 * a light tabletop tilt on fine pointers. The sequence is illustrative, not a
 * real match — Cricsheet data has no shot coordinates.
 */
export function FieldLines() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { theme } = useTheme();
  const [hud, setHud] = useState<HudState>(() => hudFor(0));

  const handleMove = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (reduced || event.pointerType === "touch") return;
      const field = fieldRef.current;
      if (!field) return;
      const rect = field.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = (event.clientX - rect.left) / rect.width - 0.5;
      const ny = (event.clientY - rect.top) / rect.height - 0.5;
      field.style.setProperty("--tilt-ry", `${(nx * 10).toFixed(2)}deg`);
      field.style.setProperty("--tilt-rx", `${(-ny * 8).toFixed(2)}deg`);
      field.style.setProperty("--tilt-x", `${(-nx * 6).toFixed(2)}px`);
      field.style.setProperty("--tilt-y", `${(-ny * 4).toFixed(2)}px`);
    },
    [reduced],
  );

  const resetTilt = useCallback(() => {
    const field = fieldRef.current;
    if (!field) return;
    field.style.setProperty("--tilt-ry", "0deg");
    field.style.setProperty("--tilt-rx", "0deg");
    field.style.setProperty("--tilt-x", "0px");
    field.style.setProperty("--tilt-y", "0px");
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const palette = FIELD_PALETTES[theme];

    let width = 0;
    let height = 0;
    let time = 0;
    let frame = 0;
    let last = 0;
    let visible = false;
    let alive = true;
    let lastHudKey = "";

    const runupPosition = (bf: number): UV => {
      if (bf < RUNUP) {
        const f = clamp01(bf / RUNUP);
        const e = Math.pow(f, 1.35);
        return lerpUV({ u: -0.075, v: -1.0 }, RELEASE_POINT, e);
      }
      const f = clamp01((bf - RUNUP) / 0.45);
      return lerpUV(RELEASE_POINT, { u: -0.04, v: -0.52 }, easeOutCubic(f) * 0.85);
    };

    const ballAt = (bf: number, outcome: Outcome, s: number): BallSample | null => {
      if (bf < RUNUP) return null;
      if (bf < BOUNCE) {
        const f = clamp01((bf - RUNUP) / (BOUNCE - RUNUP));
        return {
          uv: lerpUV(RELEASE_POINT, BOUNCE_POINT, Math.pow(f, 1.12)),
          r: (4.0 + 0.4 * Math.sin(f * Math.PI)) * s,
          alpha: 1,
        };
      }
      if (bf < CONTACT) {
        const f = clamp01((bf - BOUNCE) / (CONTACT - BOUNCE));
        const e = 1 - Math.pow(1 - f, 1.25);
        const target = outcome === "W" ? STUMPS_POINT : CONTACT_POINT;
        return { uv: lerpUV(BOUNCE_POINT, target, e), r: 4.1 * s, alpha: 1 };
      }
      const tau = bf - CONTACT;
      if (outcome === "0" || outcome === "1") {
        const dur = outcome === "0" ? 0.62 : 0.68;
        const target = fielderPosition(outcome === "0" ? POINT_FIELD : COVER_FIELD, CONTACT + dur, outcome);
        const ctrl: UV = {
          u: lerp(CONTACT_POINT.u, target.u, 0.5) + 0.035,
          v: lerp(CONTACT_POINT.v, target.v, 0.5) + 0.06,
        };
        const f = clamp01(tau / dur);
        const e = f * 0.45 + easeOutCubic(f) * 0.55;
        return {
          uv: quadUV(CONTACT_POINT, ctrl, target, Math.min(e, 1)),
          r: 4.1 * s,
          alpha: 1 - clamp01((tau - dur) / 0.26),
        };
      }
      if (outcome === "4") {
        const dur = 0.58;
        const f = clamp01(tau / dur);
        const target = polar(POLAR_FOUR, 1);
        const ctrl = polar(POLAR_FOUR + 0.14, 0.5);
        return {
          uv: quadUV(CONTACT_POINT, ctrl, target, Math.pow(f, 1.3)),
          r: 4.1 * s,
          alpha: 1 - clamp01((tau - dur) / 0.24),
        };
      }
      if (outcome === "6") {
        const dur = 0.72;
        const f = clamp01(tau / dur);
        const e = easeInOut(f);
        const target = polar(POLAR_SIX, 1);
        const ctrl = polar(POLAR_SIX + 0.2, 0.56);
        return {
          uv: quadUV(CONTACT_POINT, ctrl, target, e),
          r: 4.1 * s * (1 + 0.85 * e),
          alpha: 1 - clamp01((tau - dur) / 0.22),
        };
      }
      const f = clamp01(tau / 0.55);
      return {
        uv: quadUV(STUMPS_POINT, { u: 0.3, v: 0.58 }, { u: 0.4, v: 0.78 }, easeOutCubic(f)),
        r: 4.1 * s,
        alpha: 1 - clamp01((tau - 0.55) / 0.26),
      };
    };

    const BAT_REST = -2.2;
    const BAT_BACKLIFT = -2.98;
    const BAT_CONTACT = -0.29;
    const BAT_FOLLOW = 0.74;
    const waggle = (bf: number) => BAT_REST + 0.09 * Math.sin(bf * 9);
    const batAngle = (bf: number): number => {
      if (bf < 0.95) return waggle(bf);
      if (bf < 1.38) return lerp(BAT_REST, BAT_BACKLIFT, easeInOut(clamp01((bf - 0.95) / 0.43)));
      if (bf < CONTACT) return lerp(BAT_BACKLIFT, BAT_CONTACT, easeInOut(clamp01((bf - 1.38) / (CONTACT - 1.38))));
      if (bf < 1.74) return lerp(BAT_CONTACT, BAT_FOLLOW, easeOutCubic(clamp01((bf - CONTACT) / 0.19)));
      if (bf < 2.25) return lerp(BAT_FOLLOW, BAT_REST, easeInOut(clamp01((bf - 1.74) / 0.51)));
      return waggle(bf);
    };

    const drawStumpsAt = (x: number, y: number, k: number, rot: number, alpha: number, withBails: boolean) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.globalAlpha = alpha;
      ctx.lineCap = "round";
      const postH = 10 * k;
      const spread = 6.2 * k;
      ctx.strokeStyle = palette.stumps;
      ctx.lineWidth = 2.1 * k;
      ctx.beginPath();
      ctx.moveTo(-spread, 0);
      ctx.lineTo(-spread, -postH);
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -postH);
      ctx.moveTo(spread, 0);
      ctx.lineTo(spread, -postH);
      ctx.stroke();
      if (withBails) {
        ctx.strokeStyle = palette.bails;
        ctx.lineWidth = 1.6 * k;
        ctx.beginPath();
        ctx.moveTo(-spread - 2.4 * k, -postH - k);
        ctx.lineTo(-1.2 * k, -postH - k);
        ctx.moveTo(1.2 * k, -postH - k);
        ctx.lineTo(spread + 2.4 * k, -postH - k);
        ctx.stroke();
      }
      ctx.restore();
    };

    const draw = () => {
      if (width < 10 || height < 10) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pixelWidth = Math.round(width * dpr);
      const pixelHeight = Math.round(height * dpr);
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const t = time;
      const cx = width * 0.5;
      const cy = height * 0.5 + height * 0.015;
      const R = Math.min(width * 0.43, height * 0.62);
      const K = FIELD_K;
      const s = Math.min(Math.max(R / 190, 0.72), 1.25);
      const px = (u: number) => cx + u * R;
      const py = (v: number) => cy + v * R * K;
      const prog = Math.min(t / DRAW_SECONDS, 1);
      const arc = TAU * prog;
      const actorAlpha = clamp01((t - 0.12) / 0.48);

      // Keep the scoreboard in sync with the ball being bowled.
      const nextHud = hudFor(t);
      if (nextHud.key !== lastHudKey) {
        lastHudKey = nextHud.key;
        setHud(nextHud);
      }

      // — Field: outer rope, dashed inner ring, orbiting sweep —
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, K);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      const startAngle = -Math.PI / 2;

      ctx.strokeStyle = palette.outerGlow;
      ctx.lineWidth = 10 * s;
      ctx.beginPath();
      ctx.arc(0, 0, R, startAngle, startAngle + arc);
      ctx.stroke();

      ctx.strokeStyle = palette.outer;
      ctx.lineWidth = 1.7 * s;
      ctx.beginPath();
      ctx.arc(0, 0, R, startAngle, startAngle + arc);
      ctx.stroke();

      ctx.save();
      ctx.rotate(-t * 0.12);
      ctx.strokeStyle = palette.inner;
      ctx.lineWidth = 1.3 * s;
      ctx.setLineDash([4 * s, 9 * s]);
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.62, 0, arc);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      const sweepAmt = clamp01((prog - 0.85) / 0.15);
      if (sweepAmt > 0) {
        const head = (t * 0.34) % TAU;
        const tail = 0.95;
        const segments = 26;
        ctx.lineWidth = 2.4 * s;
        for (let i = 0; i < segments; i += 1) {
          const t0 = i / segments;
          const t1 = (i + 1) / segments;
          const a0 = (((head - tail * (1 - t0)) % TAU) + TAU) % TAU;
          let a1 = (((head - tail * (1 - t1)) % TAU) + TAU) % TAU;
          if (a1 < a0) a1 += TAU;
          const alpha = (0.03 + 0.34 * Math.pow(t0, 2.2)) * sweepAmt * actorAlpha;
          ctx.strokeStyle = palette.sweep(alpha);
          ctx.beginPath();
          ctx.arc(0, 0, R, a0, a1);
          ctx.stroke();
        }
        const hx = Math.cos(head) * R;
        const hy = Math.sin(head) * R;
        ctx.strokeStyle = palette.headRing(0.4 * sweepAmt * actorAlpha);
        ctx.lineWidth = 1.2 * s;
        ctx.beginPath();
        ctx.arc(hx, hy, 7 * s, 0, TAU);
        ctx.stroke();
        ctx.save();
        ctx.shadowColor = palette.headGlow;
        ctx.shadowBlur = 14 * s;
        ctx.fillStyle = palette.headDot(0.9 * sweepAmt * actorAlpha);
        ctx.beginPath();
        ctx.arc(hx, hy, 3.1 * s, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // — Pitch: trapezoid, creases, good-length marker —
      const pitchTop = py(-0.62);
      const pitchBottom = py(0.62);
      const halfTop = R * 0.085;
      const halfBottom = R * 0.135;
      const pitchProg = Math.min(t / (DRAW_SECONDS * 0.72), 1);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, pitchTop - 2, width, Math.max(0, (pitchBottom - pitchTop + 4) * pitchProg));
      ctx.clip();
      ctx.beginPath();
      ctx.moveTo(cx - halfTop, pitchTop);
      ctx.lineTo(cx + halfTop, pitchTop);
      ctx.lineTo(cx + halfBottom, pitchBottom);
      ctx.lineTo(cx - halfBottom, pitchBottom);
      ctx.closePath();
      ctx.fillStyle = palette.pitchFill;
      ctx.fill();
      ctx.strokeStyle = palette.pitchEdge;
      ctx.lineWidth = 1.4 * s;
      ctx.lineJoin = "round";
      ctx.stroke();

      ctx.strokeStyle = palette.crease;
      ctx.lineWidth = 1.2 * s;
      ctx.lineCap = "round";
      for (const v of [-0.5, 0.5]) {
        const y = py(v);
        const half = lerp(halfTop, halfBottom, (v + 0.62) / 1.24) + 9 * s;
        ctx.beginPath();
        ctx.moveTo(cx - half, y);
        ctx.lineTo(cx + half, y);
        ctx.stroke();
      }

      ctx.strokeStyle = palette.lengthMark;
      ctx.setLineDash([3 * s, 4 * s]);
      ctx.beginPath();
      ctx.moveTo(cx - R * 0.11, py(0.16));
      ctx.lineTo(cx + R * 0.11, py(0.16));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      const index = Math.max(0, Math.floor(t / BEAT));
      const b = t - index * BEAT;
      const outcome = OUTCOMES[index % OUTCOMES.length] ?? "0";

      // — Fielders —
      const collectIndex = outcome === "0" ? POINT_FIELD : outcome === "1" ? COVER_FIELD : -1;
      const collectDur = outcome === "0" ? 0.62 : 0.68;
      const collectTime = CONTACT + collectDur;
      ctx.lineCap = "round";
      for (let i = 0; i < FIELDERS.length; i += 1) {
        const pos = fielderPosition(i, b, outcome);
        const x = px(pos.u);
        const y = py(pos.v);
        const isCollector = i === collectIndex;
        const boost = isCollector ? clamp01((b - (collectTime - 0.28)) / 0.28) : 0;
        ctx.globalAlpha = actorAlpha;
        ctx.fillStyle = palette.fielderHalo;
        ctx.beginPath();
        ctx.arc(x, y, (8 + boost * 3) * s, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = palette.fielder;
        ctx.lineWidth = 1.4 * s;
        ctx.beginPath();
        ctx.arc(x, y, 5.6 * s, 0, TAU);
        ctx.stroke();
        ctx.fillStyle = palette.fielder;
        ctx.beginPath();
        ctx.arc(x, y, 2.4 * s, 0, TAU);
        ctx.fill();
        if (isCollector && b >= collectTime) {
          const f = clamp01((b - collectTime) / 0.34);
          ctx.strokeStyle = palette.trail((1 - f) * 0.85 * actorAlpha);
          ctx.lineWidth = 1.6 * s;
          ctx.beginPath();
          ctx.arc(x, y, (7 + f * 20) * s, 0, TAU);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;

      // — Stumps: top end static, bottom end breaks on a wicket —
      const bottomX = cx;
      const bottomY = py(0.57);
      const wicketTau = b - CONTACT;
      const wicketHit = outcome === "W" && b >= CONTACT ? easeOutCubic(clamp01(wicketTau / 0.3)) : 0;
      drawStumpsAt(cx, py(-0.57), s * 0.82, 0, actorAlpha, true);
      drawStumpsAt(
        bottomX,
        bottomY,
        s,
        wicketHit * 1.05,
        actorAlpha,
        !(outcome === "W" && b >= CONTACT),
      );

      if (outcome === "W" && b >= CONTACT) {
        const fade = 1 - clamp01((wicketTau - 1.0) / 0.28);
        ctx.save();
        ctx.globalAlpha = actorAlpha * fade;
        ctx.strokeStyle = palette.bails;
        ctx.lineWidth = 1.8 * s;
        ctx.lineCap = "round";
        const flyingBails = [
          { x0: bottomX - 8.5 * s, y0: bottomY - 12.2 * s, vx: -78 * s, vy: -150 * s, rot0: -0.1, spin: -9.5 },
          { x0: bottomX + 8.5 * s, y0: bottomY - 12.2 * s, vx: 96 * s, vy: -176 * s, rot0: 0.1, spin: 12.5 },
        ];
        for (const bail of flyingBails) {
          const bx = bail.x0 + bail.vx * wicketTau;
          const by = bail.y0 + bail.vy * wicketTau + 0.5 * 330 * s * wicketTau * wicketTau;
          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(bail.rot0 + bail.spin * wicketTau);
          ctx.beginPath();
          ctx.moveTo(-5.5 * s, 0);
          ctx.lineTo(5.5 * s, 0);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }

      // — Runners: swap ends on a single —
      const runE = outcome === "1" ? smooth(clamp01((b - 1.72) / 0.82)) : 0;
      const strikerUV = lerpUV(BATTER_STANCE, { u: -0.29, v: -0.56 }, runE);
      const nonUV = lerpUV(NON_STRIKER_STANCE, { u: 0.25, v: 0.56 }, runE);
      const drawToken = (uv: UV, color: string, runningDir: number, ringed: boolean) => {
        const x = px(uv.u);
        const y = py(uv.v);
        if (runningDir !== 0) {
          for (let k = 1; k <= 3; k += 1) {
            ctx.fillStyle = palette.trail((1 - k / 4) * 0.32 * actorAlpha);
            ctx.beginPath();
            ctx.arc(x, y + runningDir * k * 5.2 * s, (3.2 - k * 0.5) * s, 0, TAU);
            ctx.fill();
          }
        }
        ctx.globalAlpha = actorAlpha * 0.16;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, 9 * s, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = actorAlpha;
        if (ringed) {
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.4 * s;
          ctx.beginPath();
          ctx.arc(x, y, 6 * s, 0, TAU);
          ctx.stroke();
        }
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, ringed ? 2.9 * s : 3.6 * s, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
      };
      const running = runE > 0 && runE < 1;
      drawToken(nonUV, palette.nonStriker, running ? -1 : 0, false);
      drawToken(strikerUV, palette.batter, running ? 1 : 0, false);

      // — Bowler run-up and follow-through —
      if (b < RUNUP + 0.55) {
        if (b < RUNUP) {
          for (let k = 1; k <= 5; k += 1) {
            const tb = b - k * 0.045;
            if (tb < 0) break;
            const p = runupPosition(tb);
            ctx.fillStyle = palette.runup((1 - k / 6) * 0.5 * actorAlpha);
            ctx.beginPath();
            ctx.arc(px(p.u), py(p.v), (3.0 - k * 0.35) * s, 0, TAU);
            ctx.fill();
          }
        }
        const runUV = runupPosition(b);
        const rx2 = px(runUV.u);
        const ry2 = py(runUV.v);
        const bowlerFade = b < RUNUP ? 1 : 1 - clamp01((b - RUNUP) / 0.5) * 0.65;
        ctx.globalAlpha = actorAlpha * bowlerFade;
        ctx.fillStyle = palette.bowlerHalo;
        ctx.beginPath();
        ctx.arc(rx2, ry2, 9 * s, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = palette.bowler;
        ctx.lineWidth = 1.5 * s;
        ctx.beginPath();
        ctx.arc(rx2, ry2, 6 * s, 0, TAU);
        ctx.stroke();
        ctx.fillStyle = palette.bowler;
        ctx.beginPath();
        ctx.arc(rx2, ry2, 2.8 * s, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // — Bat swing —
      const batPivotX = px(BAT_PIVOT.u);
      const batPivotY = py(BAT_PIVOT.v);
      const gripLen = 9 * s;
      const batLen = 37 * s;
      ctx.save();
      ctx.translate(batPivotX, batPivotY);
      ctx.rotate(batAngle(b));
      ctx.globalAlpha = actorAlpha;
      ctx.lineCap = "round";
      ctx.strokeStyle = palette.batHandle;
      ctx.lineWidth = 3.0 * s;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(gripLen, 0);
      ctx.stroke();
      ctx.strokeStyle = palette.bat;
      ctx.lineWidth = 5.4 * s;
      ctx.beginPath();
      ctx.moveTo(gripLen, 0);
      ctx.lineTo(batLen, 0);
      ctx.stroke();
      ctx.strokeStyle = palette.batEdge;
      ctx.lineWidth = 1.0 * s;
      ctx.beginPath();
      ctx.moveTo(gripLen + 6 * s, -1.9 * s);
      ctx.lineTo(batLen - 4 * s, -1.9 * s);
      ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = actorAlpha;
      ctx.fillStyle = palette.batter;
      ctx.beginPath();
      ctx.arc(batPivotX, batPivotY, 3.0 * s, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;

      // — Bounce dust ring on the length marker —
      if (b >= BOUNCE && b <= BOUNCE + 0.38) {
        const f = clamp01((b - BOUNCE) / 0.38);
        ctx.strokeStyle = palette.dust((1 - f) * 0.55 * actorAlpha);
        ctx.lineWidth = 1.2 * s;
        ctx.beginPath();
        ctx.arc(px(BOUNCE_POINT.u), py(BOUNCE_POINT.v), (3 + f * 13) * s, 0, TAU);
        ctx.stroke();
      }

      // — Bat contact spark, or rose impact ring on the stumps —
      if (outcome !== "W" && b >= CONTACT && b <= CONTACT + 0.28) {
        const f = (b - CONTACT) / 0.28;
        const x = px(CONTACT_POINT.u);
        const y = py(CONTACT_POINT.v);
        ctx.strokeStyle = palette.spark((1 - f) * 0.9 * actorAlpha);
        ctx.lineWidth = 1.8 * s;
        ctx.beginPath();
        ctx.arc(x, y, (5 + f * 19) * s, 0, TAU);
        ctx.stroke();
        for (let i = 0; i < 4; i += 1) {
          const a = -0.6 + i * 0.55;
          const r0 = (9 + f * 18) * s;
          const r1 = r0 + (7 - f * 4) * s;
          ctx.beginPath();
          ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
          ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
          ctx.stroke();
        }
      }
      if (outcome === "W" && b >= CONTACT) {
        const f = clamp01((b - CONTACT) / 0.45);
        ctx.strokeStyle = palette.wicket((1 - f) * 0.9 * actorAlpha);
        ctx.lineWidth = 2 * s;
        ctx.beginPath();
        ctx.arc(bottomX, bottomY - 5 * s, (7 + f * 28) * s, 0, TAU);
        ctx.stroke();
        for (let i = 0; i < 5; i += 1) {
          const a = -Math.PI * 0.9 + i * 0.45;
          const r0 = (10 + f * 26) * s;
          const r1 = r0 + (8 - f * 5) * s;
          ctx.beginPath();
          ctx.moveTo(bottomX + Math.cos(a) * r0, bottomY - 5 * s + Math.sin(a) * r0);
          ctx.lineTo(bottomX + Math.cos(a) * r1, bottomY - 5 * s + Math.sin(a) * r1);
          ctx.stroke();
        }
      }

      // — Boundary flash: cyan arc for a four, gold burst for a six —
      if (outcome === "4") {
        const flashStart = CONTACT + 0.5;
        const flashEnd = CONTACT + 1.08;
        if (b >= flashStart && b <= flashEnd) {
          const env = clamp01((b - flashStart) / 0.12) * (1 - clamp01((b - flashStart - 0.22) / 0.36));
          const span = 0.26 + 0.1 * env;
          ctx.lineCap = "round";
          ctx.strokeStyle = palette.boundaryFour(0.22 * env * actorAlpha);
          ctx.lineWidth = 11 * s;
          ctx.beginPath();
          ctx.ellipse(cx, cy, R, K * R, 0, POLAR_FOUR - span - 0.02, POLAR_FOUR + span + 0.02);
          ctx.stroke();
          ctx.strokeStyle = palette.boundaryFour(0.95 * env * actorAlpha);
          ctx.lineWidth = 2.6 * s;
          ctx.beginPath();
          ctx.ellipse(cx, cy, R, K * R, 0, POLAR_FOUR - span, POLAR_FOUR + span);
          ctx.stroke();
          const p = polar(POLAR_FOUR, 1);
          const rx = px(p.u);
          const ry = py(p.v);
          const rf = clamp01((b - (CONTACT + 0.56)) / 0.42);
          ctx.strokeStyle = palette.boundaryFour((1 - rf) * 0.8 * actorAlpha);
          ctx.lineWidth = 1.8 * s;
          ctx.beginPath();
          ctx.arc(rx, ry, (5 + rf * 30) * s, 0, TAU);
          ctx.stroke();
        }
      }
      if (outcome === "6") {
        const flashStart = CONTACT + 0.64;
        const flashEnd = CONTACT + 1.22;
        if (b >= flashStart && b <= flashEnd) {
          const env = clamp01((b - flashStart) / 0.1) * (1 - clamp01((b - flashStart - 0.24) / 0.34));
          const span = 0.22 + 0.14 * env;
          ctx.lineCap = "round";
          ctx.strokeStyle = palette.boundarySix(0.25 * env * actorAlpha);
          ctx.lineWidth = 12 * s;
          ctx.beginPath();
          ctx.ellipse(cx, cy, R, K * R, 0, POLAR_SIX - span - 0.03, POLAR_SIX + span + 0.03);
          ctx.stroke();
          ctx.strokeStyle = palette.boundarySix(0.98 * env * actorAlpha);
          ctx.lineWidth = 2.8 * s;
          ctx.beginPath();
          ctx.ellipse(cx, cy, R, K * R, 0, POLAR_SIX - span, POLAR_SIX + span);
          ctx.stroke();
          const p = polar(POLAR_SIX, 1);
          const rx = px(p.u);
          const ry = py(p.v);
          const rf = clamp01((b - (CONTACT + 0.7)) / 0.48);
          ctx.strokeStyle = palette.boundarySix((1 - rf) * 0.9 * actorAlpha);
          ctx.lineWidth = 2.2 * s;
          ctx.beginPath();
          ctx.arc(rx, ry, (6 + rf * 38) * s, 0, TAU);
          ctx.stroke();
          const rf2 = clamp01((b - (CONTACT + 0.78)) / 0.42);
          if (rf2 > 0) {
            ctx.strokeStyle = palette.boundarySix((1 - rf2) * 0.55 * actorAlpha);
            ctx.lineWidth = 1.4 * s;
            ctx.beginPath();
            ctx.arc(rx, ry, (6 + rf2 * 24) * s, 0, TAU);
            ctx.stroke();
          }
          const sp = clamp01((b - (CONTACT + 0.7)) / 0.42);
          if (sp > 0 && sp < 1) {
            const baseAngle = Math.atan2(p.v * K, p.u);
            for (let i = 0; i < 7; i += 1) {
              const a = baseAngle + (i - 3) * 0.28 + 0.1 * Math.sin(i * 2.1);
              const r0 = (8 + sp * 34) * s;
              const r1 = r0 + (9 - sp * 5) * s;
              ctx.strokeStyle = palette.boundarySix((1 - sp) * 0.85 * actorAlpha);
              ctx.lineWidth = 1.6 * s;
              ctx.beginPath();
              ctx.moveTo(rx + Math.cos(a) * r0, ry + Math.sin(a) * r0);
              ctx.lineTo(rx + Math.cos(a) * r1, ry + Math.sin(a) * r1);
              ctx.stroke();
            }
          }
        }
      }

      // — Ball trail and ball —
      ctx.lineCap = "round";
      for (let k = 1; k <= 8; k += 1) {
        const tb = b - k * 0.033;
        const sample = ballAt(tb, outcome, s);
        if (!sample) continue;
        const f = 1 - k / 9;
        const ink = outcome === "6" && tb >= CONTACT ? palette.boundarySix : palette.trail;
        ctx.fillStyle = ink(f * f * 0.42 * sample.alpha * actorAlpha);
        ctx.beginPath();
        ctx.arc(px(sample.uv.u), py(sample.uv.v), Math.max(0.6, sample.r * (0.35 + f * 0.45)), 0, TAU);
        ctx.fill();
      }
      const ball = ballAt(b, outcome, s);
      if (ball && ball.alpha > 0.01) {
        const bx = px(ball.uv.u);
        const by = py(ball.uv.v);
        const glowR = ball.r * (outcome === "6" && b >= CONTACT ? 4.6 : 3.4);
        const glow = ctx.createRadialGradient(bx, by, 0, bx, by, glowR);
        glow.addColorStop(0, palette.ballGlow(0.7 * ball.alpha * actorAlpha));
        glow.addColorStop(1, palette.ballGlow(0));
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(bx, by, glowR, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = ball.alpha * actorAlpha;
        ctx.fillStyle = palette.ball;
        ctx.beginPath();
        ctx.arc(bx, by, ball.r, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
        ctx.beginPath();
        ctx.arc(bx - ball.r * 0.3, by - ball.r * 0.34, Math.max(0.8, ball.r * 0.28), 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    };

    const tick = (now: number) => {
      frame = 0;
      if (!alive || !visible) return;
      if (!last) last = now;
      const delta = Math.min((now - last) / 1000, 0.05);
      last = now;
      time += delta;
      draw();
      frame = window.requestAnimationFrame(tick);
    };

    const start = () => {
      if (reduced || frame || !visible || document.hidden) return;
      last = 0;
      frame = window.requestAnimationFrame(tick);
    };

    const stop = () => {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
    };

    const measure = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      draw();
    };

    const resize = new ResizeObserver(measure);
    resize.observe(canvas);

    if (reduced) {
      time = REDUCED_TIME;
      measure();
      return () => {
        alive = false;
        resize.disconnect();
      };
    }

    measure();
    const observer = new IntersectionObserver(
      (entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
        if (visible) start();
        else stop();
      },
      { threshold: 0.01 },
    );
    observer.observe(canvas);
    const onVisibility = () => {
      if (document.hidden) stop();
      else if (visible) start();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      alive = false;
      stop();
      resize.disconnect();
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [reduced, theme]);

  return (
    <div
      ref={fieldRef}
      className={styles.field}
      aria-hidden="true"
      onPointerMove={handleMove}
      onPointerLeave={resetTilt}
      onPointerCancel={resetTilt}
    >
      <canvas ref={canvasRef} className={styles.canvas} />
      <div className={styles.hud}>
        <div className={styles.hudHead}>
          <span className={styles.hudKicker}>Match moment</span>
          <span className={styles.hudOver}>Over {String(hud.over).padStart(2, "0")}</span>
          <span className={styles.hudScore}>
            {hud.runs}
            <span className={styles.hudWickets}>/{hud.wickets}</span>
          </span>
        </div>
        <div className={styles.hudBalls}>
          {hud.chips.map((value, i) => {
            const active = i === hud.slot;
            const tone =
              value === "W"
                ? styles.chipW
                : value === "4"
                  ? styles.chipFour
                  : value === "6"
                    ? styles.chipSix
                    : value === "1"
                      ? styles.chipOne
                      : "";
            return (
              <span
                key={i}
                className={`${styles.chip} ${value ? styles.chipFilled : ""} ${
                  active ? styles.chipActive : ""
                } ${tone}`.trim()}
              >
                {value ?? ""}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

