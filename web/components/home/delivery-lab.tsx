"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "../Button";
import { useReducedMotion } from "../hooks";
import styles from "./delivery.module.css";

const TAU = Math.PI * 2;
const BALL_RADIUS = 0.23;
const BOWL_MS = 1550;
const BOUNCE_K = 0.56;
const INITIAL_BOWL_MS = 1600;
const AUTO_GAP_MS = 2200;
const RESET_AFTER_S = 2.9;
const GRAVITY = -9.8;

type Vec = { x: number; y: number; z: number };
type Phase = "idle" | "bowl" | "after" | "posed";

type Camera = {
  pos: Vec;
  fwd: Vec;
  right: Vec;
  up: Vec;
  focal: number;
  cx: number;
  cy: number;
};

type Projected = {
  x: number;
  y: number;
  scale: number;
  depth: number;
  visible: boolean;
};

type Piece = {
  kind: "stump" | "bail";
  restCenter: Vec;
  center: Vec;
  restAxis: Vec;
  axis: Vec;
  len: number;
  radius: number;
  vel: Vec;
  omega: Vec;
};

type Mote = {
  p: Vec;
  v: Vec;
  life: number;
  max: number;
  size: number;
};

const vec = (x = 0, y = 0, z = 0): Vec => ({ x, y, z });
const add = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const mul = (v: Vec, scalar: number): Vec => ({ x: v.x * scalar, y: v.y * scalar, z: v.z * scalar });
const dot = (a: Vec, b: Vec): number => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec, b: Vec): Vec => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const normalize = (v: Vec): Vec => {
  const length = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / length, y: v.y / length, z: v.z / length };
};
const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

function makeCamera(w: number, h: number): Camera {
  const pos = vec(4.5, 2.8, -9.8);
  const target = vec(0.15, 0.75, 4.2);
  const fwd = normalize(sub(target, pos));
  const right = normalize(vec(fwd.z, 0, -fwd.x));
  const up = normalize(cross(fwd, right));
  return {
    pos,
    fwd,
    right,
    up,
    focal: Math.min(h * 2.12, w * 1.48),
    cx: w * 0.5,
    cy: h * 0.56,
  };
}

function project(cam: Camera, p: Vec): Projected {
  const rel = sub(p, cam.pos);
  const depth = dot(rel, cam.fwd);
  if (depth <= 0.15) {
    return { x: 0, y: 0, scale: 0, depth, visible: false };
  }
  const xc = dot(rel, cam.right);
  const yc = dot(rel, cam.up);
  const scale = cam.focal / depth;
  return {
    x: cam.cx + xc * scale,
    y: cam.cy - yc * scale,
    scale,
    depth,
    visible: true,
  };
}

function ballAt(k: number): Vec {
  const s = clamp(k, 0, 1);
  let y: number;
  if (s <= BOUNCE_K) {
    const u = s / BOUNCE_K;
    y = 0.22 + 1.75 * (1 - u) * (1 - u);
  } else {
    const u = (s - BOUNCE_K) / (1 - BOUNCE_K);
    y = 0.22 + 0.6 * (1 - (1 - u) * (1 - u));
  }
  return vec(0.62 * (1 - s) + 0.14 * Math.sin(Math.PI * s), y, -2.4 + 10.6 * s);
}

function createPieces(): Piece[] {
  const stumps: Piece[] = [-0.23, 0, 0.23].map((x) => ({
    kind: "stump",
    restCenter: vec(x, 0.54, 8.2),
    center: vec(x, 0.54, 8.2),
    restAxis: vec(0, 1, 0),
    axis: vec(0, 1, 0),
    len: 1.08,
    radius: 0.055,
    vel: vec(),
    omega: vec(),
  }));
  const bails: Piece[] = [-0.115, 0.115].map((x) => ({
    kind: "bail",
    restCenter: vec(x, 1.11, 8.2),
    center: vec(x, 1.11, 8.2),
    restAxis: vec(1, 0, 0),
    axis: vec(1, 0, 0),
    len: 0.22,
    radius: 0.034,
    vel: vec(),
    omega: vec(),
  }));
  return [...stumps, ...bails];
}

function resetPieces(pieces: Piece[]) {
  for (const piece of pieces) {
    piece.center = { ...piece.restCenter };
    piece.axis = { ...piece.restAxis };
    piece.vel = vec();
    piece.omega = vec();
  }
}

function scatterPieces(pieces: Piece[]) {
  for (const piece of pieces) {
    const side = piece.restCenter.x < 0 ? -1 : 1;
    if (piece.kind === "stump") {
      piece.vel = vec(
        side * (1.15 + Math.random() * 1.85),
        1.7 + Math.random() * 2.1,
        1.0 + Math.random() * 2.0,
      );
      piece.omega = vec((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 8, side * (3 + Math.random() * 9));
    } else {
      piece.vel = vec(
        side * (2.1 + Math.random() * 2.2),
        2.5 + Math.random() * 2.0,
        0.8 + Math.random() * 2.0,
      );
      piece.omega = vec(
        (Math.random() - 0.5) * 24,
        (Math.random() - 0.5) * 14,
        side * (6 + Math.random() * 12),
      );
    }
  }
}

/** Deterministic fallen-stumps pose used when motion is reduced. */
function poseFallen(pieces: Piece[]) {
  resetPieces(pieces);
  pieces.forEach((piece, index) => {
    if (piece.kind === "stump") {
      const dir = piece.restCenter.x < 0 ? -1 : piece.restCenter.x > 0 ? 1 : 0.25;
      piece.center = vec(piece.restCenter.x + dir * 0.42 + 0.12, piece.radius + 0.01, 8.36 + (index % 2) * 0.24);
      piece.axis = normalize(vec(dir * 0.55, 0, 1));
    } else {
      const dir = piece.restCenter.x < 0 ? -1 : 1;
      piece.center = vec(piece.restCenter.x + dir * 0.55, piece.radius + 0.006, 8.58 + (index === 3 ? 0.26 : 0));
      piece.axis = normalize(vec(dir * 0.85, 0, 0.55));
    }
  });
}

function stepPieces(pieces: Piece[], dt: number) {
  for (const piece of pieces) {
    piece.vel.y += GRAVITY * dt;
    piece.center = add(piece.center, mul(piece.vel, dt));
    piece.axis = normalize(add(piece.axis, mul(cross(piece.omega, piece.axis), dt)));

    if (piece.center.y <= piece.radius) {
      piece.center.y = piece.radius;
      if (piece.vel.y < 0) {
        const impact = -piece.vel.y;
        piece.vel.y = impact > 0.55 ? impact * 0.36 : 0;
        piece.vel.x *= 0.74;
        piece.vel.z *= 0.74;
        piece.omega = mul(piece.omega, 0.58);
      }

      const flat = Math.hypot(piece.axis.x, piece.axis.z);
      if (flat < 0.22) {
        const side = piece.restCenter.x < 0 ? -1 : 1;
        piece.axis = normalize(vec(side, 0, 0.18));
      } else {
        piece.axis = normalize(vec(piece.axis.x / flat, 0, piece.axis.z / flat));
      }

      if (piece.vel.y === 0) {
        const drag = Math.max(0, 1 - 2.8 * dt);
        piece.vel.x *= drag;
        piece.vel.z *= drag;
        piece.omega = mul(piece.omega, Math.max(0, 1 - 4.5 * dt));
      }
    }
  }
}

function spawnMotes(): Mote[] {
  return Array.from({ length: 11 }, () => {
    const angle = Math.random() * TAU;
    const speed = 0.35 + Math.random() * 0.75;
    const max = 0.45 + Math.random() * 0.25;
    return {
      p: vec((Math.random() - 0.5) * 0.5, 0.06 + Math.random() * 0.14, 8.22 + Math.random() * 0.22),
      v: vec(Math.cos(angle) * speed, 0.32 + Math.random() * 0.62, Math.sin(angle) * speed * 0.55),
      life: max,
      max,
      size: 1 + Math.random() * 2.2,
    };
  });
}

function stepMotes(motes: Mote[], dt: number): Mote[] {
  for (const mote of motes) {
    mote.v.y -= 1.6 * dt;
    mote.p = add(mote.p, mul(mote.v, dt));
    mote.life -= dt;
  }
  return motes.filter((mote) => mote.life > 0);
}

function fillProjectedPolygon(ctx: CanvasRenderingContext2D, points: Projected[], fill: string) {
  if (points.some((point) => !point.visible)) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function groundRect(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  xMin: number,
  xMax: number,
  zMin: number,
  zMax: number,
  fill: string,
) {
  fillProjectedPolygon(
    ctx,
    [
      project(cam, vec(xMin, 0, zMin)),
      project(cam, vec(xMax, 0, zMin)),
      project(cam, vec(xMax, 0, zMax)),
      project(cam, vec(xMin, 0, zMax)),
    ],
    fill,
  );
}

function groundEllipse(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  x: number,
  z: number,
  rx: number,
  rz: number,
  fill: string,
) {
  const points: Projected[] = [];
  for (let i = 0; i < 20; i++) {
    const angle = (i / 20) * TAU;
    const p = project(cam, vec(x + Math.cos(angle) * rx, 0.01, z + Math.sin(angle) * rz));
    if (!p.visible) return;
    points.push(p);
  }
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawLightBank(ctx: CanvasRenderingContext2D, x: number, y: number, unit: number) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, unit * 5.5);
  glow.addColorStop(0, "rgba(255,244,214,0.2)");
  glow.addColorStop(0.28, "rgba(255,244,214,0.07)");
  glow.addColorStop(1, "rgba(255,244,214,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, unit * 5.5, 0, TAU);
  ctx.fill();

  ctx.fillStyle = "rgba(5,12,10,0.85)";
  ctx.fillRect(x - unit * 0.1, y + unit * 0.28, unit * 0.2, unit * 2.1);

  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      const lx = x + (col - 1.5) * unit * 0.36 + (row ? unit * 0.02 : 0);
      const ly = y + row * unit * 0.28 - unit * 0.1;
      ctx.fillStyle = row ? "rgba(255,248,228,0.55)" : "rgba(255,248,228,0.72)";
      ctx.beginPath();
      ctx.ellipse(lx, ly, unit * 0.12, unit * 0.075, 0, 0, TAU);
      ctx.fill();
    }
  }
}

function drawSky(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#030807");
  bg.addColorStop(0.42, "#06100d");
  bg.addColorStop(0.72, "#0a1c16");
  bg.addColorStop(1, "#08130f");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const glow = ctx.createRadialGradient(w * 0.55, h * 0.44, 0, w * 0.55, h * 0.44, Math.max(w * 0.62, h * 1.2));
  glow.addColorStop(0, "rgba(45,212,191,0.1)");
  glow.addColorStop(0.42, "rgba(24,105,87,0.07)");
  glow.addColorStop(1, "rgba(3,8,7,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  const horizon = ctx.createLinearGradient(0, h * 0.3, 0, h * 0.58);
  horizon.addColorStop(0, "rgba(4,9,8,0)");
  horizon.addColorStop(0.5, "rgba(16,58,47,0.16)");
  horizon.addColorStop(1, "rgba(4,9,8,0)");
  ctx.fillStyle = horizon;
  ctx.fillRect(0, h * 0.3, w, h * 0.28);

  ctx.save();
  ctx.globalCompositeOperation = "screen";
  drawLightBank(ctx, w * 0.12, h * 0.1, Math.max(18, w * 0.028));
  drawLightBank(ctx, w * 0.87, h * 0.30, Math.max(13, w * 0.02));
  ctx.restore();
}

function drawGround(ctx: CanvasRenderingContext2D, cam: Camera, w: number, h: number) {
  const base = ctx.createLinearGradient(0, h * 0.5, 0, h);
  base.addColorStop(0, "rgba(5,14,11,0)");
  base.addColorStop(0.42, "rgba(8,25,19,0.7)");
  base.addColorStop(1, "rgba(6,18,14,0.95)");
  ctx.fillStyle = base;
  ctx.fillRect(0, h * 0.5, w, h * 0.5);

  const bands = 17;
  const zFar = 46;
  const zNear = -5.8;
  for (let i = 0; i < bands; i++) {
    const z1 = zFar + (zNear - zFar) * (i / bands);
    const z2 = zFar + (zNear - zFar) * ((i + 1) / bands);
    groundRect(ctx, cam, -8, 8, z2, z1, i % 2 ? "rgba(24,68,51,0.42)" : "rgba(9,30,22,0.34)");
  }

  // Warm worn strip down the pitch.
  groundEllipse(ctx, cam, 0.35, 3.4, 0.72, 1.5, "rgba(98,78,46,0.22)");
  groundEllipse(ctx, cam, -0.05, 6.1, 0.45, 1.15, "rgba(255,244,210,0.07)");

  const pitch = [
    project(cam, vec(-1.7, 0, -5.6)),
    project(cam, vec(1.7, 0, -5.6)),
    project(cam, vec(1.7, 0, 10.6)),
    project(cam, vec(-1.7, 0, 10.6)),
  ];
  if (!pitch.some((point) => !point.visible)) {
    const tan = ctx.createLinearGradient(pitch[0].x, pitch[0].y, pitch[2].x, pitch[2].y);
    tan.addColorStop(0, "#c7af7a");
    tan.addColorStop(0.55, "#b89f6c");
    tan.addColorStop(1, "#9e895e");
    ctx.beginPath();
    ctx.moveTo(pitch[0].x, pitch[0].y);
    for (let i = 1; i < pitch.length; i++) ctx.lineTo(pitch[i].x, pitch[i].y);
    ctx.closePath();
    ctx.fillStyle = tan;
    ctx.fill();
    ctx.strokeStyle = "rgba(4,9,7,0.45)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  const crease = "rgba(247,238,211,0.7)";
  groundRect(ctx, cam, -1.28, 1.28, 6.935, 6.995, crease);
  groundRect(ctx, cam, -1.32, 1.32, 8.225, 8.285, crease);
  groundRect(ctx, cam, -0.69, -0.63, 6.95, 8.9, crease);
  groundRect(ctx, cam, 0.63, 0.69, 6.95, 8.9, crease);
}

function drawVignette(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const bottom = ctx.createLinearGradient(0, h * 0.55, 0, h);
  bottom.addColorStop(0, "rgba(2,6,5,0)");
  bottom.addColorStop(1, "rgba(2,6,5,0.5)");
  ctx.fillStyle = bottom;
  ctx.fillRect(0, h * 0.55, w, h * 0.45);

  const edges = ctx.createRadialGradient(
    w * 0.5,
    h * 0.45,
    Math.min(w, h) * 0.25,
    w * 0.5,
    h * 0.45,
    Math.max(w, h) * 0.72,
  );
  edges.addColorStop(0, "rgba(0,0,0,0)");
  edges.addColorStop(1, "rgba(0,0,0,0.38)");
  ctx.fillStyle = edges;
  ctx.fillRect(0, 0, w, h);
}

function drawTrail(ctx: CanvasRenderingContext2D, cam: Camera, k: number, alpha: number) {
  const steps = Math.max(2, Math.round(k * 26));
  ctx.save();
  ctx.lineCap = "round";
  ctx.setLineDash([2, 5]);
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = `rgba(243,247,245,${(0.34 * alpha).toFixed(3)})`;
  ctx.beginPath();
  let started = false;
  for (let i = 0; i <= steps; i++) {
    const point = project(cam, ballAt((k * i) / steps));
    if (!point.visible) continue;
    if (!started) {
      ctx.moveTo(point.x, point.y);
      started = true;
    } else {
      ctx.lineTo(point.x, point.y);
    }
  }
  ctx.stroke();
  ctx.setLineDash([]);

  if (k >= BOUNCE_K - 0.01) {
    const bounce = ballAt(BOUNCE_K);
    const point = project(cam, vec(bounce.x, 0.02, bounce.z));
    if (point.visible) {
      ctx.strokeStyle = `rgba(251,191,36,${(0.52 * alpha).toFixed(3)})`;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(point.x, point.y, Math.max(4, 0.17 * point.scale), Math.max(1.6, 0.06 * point.scale), 0, 0, TAU);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawPiece(ctx: CanvasRenderingContext2D, cam: Camera, piece: Piece) {
  const a = project(cam, sub(piece.center, mul(piece.axis, piece.len / 2)));
  const b = project(cam, add(piece.center, mul(piece.axis, piece.len / 2)));
  if (!a.visible || !b.visible) return;

  const width = Math.max(1.7, piece.radius * 2 * ((a.scale + b.scale) / 2));
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy) || 1;
  const nx = -dy / length;
  const ny = dx / length;
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;

  const grad = ctx.createLinearGradient(
    mx - (nx * width) / 2,
    my - (ny * width) / 2,
    mx + (nx * width) / 2,
    my + (ny * width) / 2,
  );
  if (piece.kind === "stump") {
    grad.addColorStop(0, "#77694d");
    grad.addColorStop(0.34, "#d9caa8");
    grad.addColorStop(0.58, "#fff6e2");
    grad.addColorStop(0.82, "#d6c5a0");
    grad.addColorStop(1, "#8d7a58");
  } else {
    grad.addColorStop(0, "#827253");
    grad.addColorStop(0.42, "#e2d3b3");
    grad.addColorStop(0.64, "#fff7e6");
    grad.addColorStop(1, "#9a8763");
  }

  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(3,8,6,0.55)";
  ctx.lineWidth = width + 2.4;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();

  ctx.strokeStyle = grad;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();

  ctx.strokeStyle = "rgba(255,251,240,0.55)";
  ctx.lineWidth = Math.max(0.6, width * 0.16);
  ctx.beginPath();
  ctx.moveTo(a.x - nx * width * 0.18, a.y - ny * width * 0.18);
  ctx.lineTo(b.x - nx * width * 0.18, b.y - ny * width * 0.18);
  ctx.stroke();
  ctx.restore();
}

function drawMotes(ctx: CanvasRenderingContext2D, cam: Camera, motes: Mote[]) {
  for (const mote of motes) {
    const p = project(cam, mote.p);
    if (!p.visible) continue;
    const alpha = Math.max(0, mote.life / mote.max);
    ctx.fillStyle = `rgba(226,210,178,${(alpha * 0.55).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(0.7, mote.size * (0.6 + 0.4 * alpha)), 0, TAU);
    ctx.fill();
  }
}

function drawBall(ctx: CanvasRenderingContext2D, cam: Camera, pos: Vec, radiusWorld: number, spin: number) {
  const p = project(cam, pos);
  if (!p.visible) return;
  const r = clamp(radiusWorld * p.scale, 2.4, 18);

  ctx.save();
  const glow = ctx.createRadialGradient(p.x, p.y, r * 0.5, p.x, p.y, r * 2.7);
  glow.addColorStop(0, "rgba(235,64,84,0.26)");
  glow.addColorStop(0.45, "rgba(186,32,56,0.1)");
  glow.addColorStop(1, "rgba(186,32,56,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 2.7, 0, TAU);
  ctx.fill();

  const grad = ctx.createRadialGradient(p.x - r * 0.38, p.y - r * 0.42, r * 0.06, p.x, p.y, r * 1.08);
  grad.addColorStop(0, "#ff9aa4");
  grad.addColorStop(0.24, "#ef4960");
  grad.addColorStop(0.58, "#c11c35");
  grad.addColorStop(0.84, "#870e24");
  grad.addColorStop(1, "#520716");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, TAU);
  ctx.fill();

  ctx.strokeStyle = "rgba(35,3,9,0.55)";
  ctx.lineWidth = Math.max(0.7, r * 0.09);
  ctx.beginPath();
  ctx.arc(p.x, p.y, r - 0.4, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, TAU);
  ctx.clip();
  ctx.translate(p.x, p.y);
  ctx.rotate(spin);

  const bulge = Math.cos(spin * 0.63);
  ctx.strokeStyle = "rgba(250,235,208,0.92)";
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(0.8, r * 0.115);
  ctx.setLineDash([Math.max(1.6, r * 0.3), Math.max(1, r * 0.18)]);
  for (const offset of [-r * 0.34, r * 0.26]) {
    ctx.beginPath();
    ctx.moveTo(-r * 1.05, offset + r * 0.24 * bulge);
    ctx.quadraticCurveTo(0, offset + r * 0.55, r * 1.05, offset - r * 0.24 * bulge);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  ctx.fillStyle = "rgba(255,255,255,0.32)";
  ctx.beginPath();
  ctx.ellipse(-r * 0.36, -r * 0.4, r * 0.2, r * 0.13, -0.6, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/**
 * Home-page Delivery lab: a hand-projected Canvas 2D delivery that runs from
 * release to bounce to stumps. Motion is on-demand only (while the panel is in
 * view and a ball is live); reduced motion shows a static posed scene and
 * advances the wicket tally and live status instantly on activation.
 */
export function DeliveryLab() {
  const reduced = useReducedMotion();
  const [wickets, setWickets] = useState(0);
  const [announcement, setAnnouncement] = useState("");
  const wicketsRef = useRef(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const calloutRef = useRef<HTMLSpanElement | null>(null);
  const bowlRef = useRef<() => void>(() => {});

  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let alive = true;
    let visible = false;
    let width = 1;
    let height = 1;
    let dpr = 1;
    let phase: Phase = "idle";
    let ballVisible = false;
    let ballPos = vec();
    let ballVel = vec();
    let ballSpin = 0;
    let trailK = 0;
    let trailAlpha = 0;
    let shake = 0;
    let afterT = 0;
    let bowlElapsed = 0;
    let autoTimer = 0;
    let rafId = 0;
    let lastFrame = 0;

    const pieces = createPieces();
    let motes: Mote[] = [];

    const resize = () => {
      const rect = stage.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    };

    const draw = () => {
      if (!alive) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const cam = makeCamera(width, height);

      drawSky(ctx, width, height);
      ctx.save();
      if (shake > 0.002) {
        ctx.translate((Math.random() * 2 - 1) * shake * 3.4, (Math.random() * 2 - 1) * shake * 2.2);
      }
      drawGround(ctx, cam, width, height);

      if (phase === "idle" || phase === "bowl") {
        groundEllipse(ctx, cam, 0, 8.2, 0.75, 0.23, "rgba(2,7,5,0.46)");
      }
      if (trailAlpha > 0.01) drawTrail(ctx, cam, trailK, trailAlpha);

      if (ballVisible) {
        const lift = clamp(ballPos.y / 3.4, 0, 1);
        groundEllipse(
          ctx,
          cam,
          ballPos.x,
          ballPos.z,
          0.16 + lift * 0.08,
          0.08 + lift * 0.03,
          `rgba(0,0,0,${(0.2 + 0.16 * lift).toFixed(3)})`,
        );
      }

      const ordered = pieces
        .map((piece) => ({ piece, projected: project(cam, piece.center) }))
        .filter((item) => item.projected.visible)
        .sort((a, b) => b.projected.depth - a.projected.depth);
      for (const item of ordered) drawPiece(ctx, cam, item.piece);

      drawMotes(ctx, cam, motes);
      if (ballVisible) drawBall(ctx, cam, ballPos, BALL_RADIUS, ballSpin);

      ctx.restore();
      drawVignette(ctx, width, height);
    };

    const registerWicket = (animateCallout: boolean) => {
      wicketsRef.current += 1;
      const count = wicketsRef.current;
      setWickets(count);
      setAnnouncement(`Bowled! ${count} ${count === 1 ? "wicket" : "wickets"} taken.`);
      if (animateCallout) {
        const el = calloutRef.current;
        if (el) {
          el.classList.remove(styles.callOn);
          void el.offsetWidth;
          el.classList.add(styles.callOn);
        }
      }
    };

    const clearAuto = () => {
      if (autoTimer) {
        window.clearTimeout(autoTimer);
        autoTimer = 0;
      }
    };

    const scheduleAuto = (delay: number) => {
      clearAuto();
      if (!alive || reduced || !visible || phase !== "idle") return;
      autoTimer = window.setTimeout(() => {
        autoTimer = 0;
        if (alive && !reduced && visible && phase === "idle") startBowl();
      }, delay);
    };

    const startLoop = () => {
      if (!alive || rafId) return;
      lastFrame = performance.now();
      rafId = requestAnimationFrame(tick);
    };

    const startBowl = () => {
      if (!alive) return;
      clearAuto();
      resetPieces(pieces);
      motes = [];
      shake = 0;
      trailK = 0;
      trailAlpha = 0;
      bowlElapsed = 0;
      afterT = 0;
      ballSpin = 0;
      ballVel = vec();
      phase = "bowl";
      ballVisible = true;
      ballPos = ballAt(0);
      draw();
      startLoop();
    };

    const tick = (now: number) => {
      rafId = 0;
      if (!alive || !visible) return;
      const dt = Math.min(0.04, Math.max(0.001, (now - lastFrame) / 1000));
      lastFrame = now;

      if (phase === "bowl") {
        bowlElapsed += dt * 1000;
        const k = clamp(bowlElapsed / BOWL_MS, 0, 1);
        trailK = k;
        trailAlpha = 0.9;
        ballPos = ballAt(k);
        ballSpin += dt * 13.5;
        if (k >= 1) {
          phase = "after";
          afterT = 0;
          shake = 1;
          scatterPieces(pieces);
          motes = spawnMotes();
          ballPos = ballAt(1);
          ballVel = vec(-1.35 + Math.random() * 0.6, 1.15 + Math.random() * 0.65, -1.15 - Math.random() * 0.85);
          registerWicket(true);
        }
      } else if (phase === "after") {
        afterT += dt;
        ballSpin += dt * 10;
        shake *= Math.exp(-dt * 6.5);
        stepPieces(pieces, dt);
        ballVel.y += GRAVITY * dt;
        ballPos = add(ballPos, mul(ballVel, dt));
        if (ballPos.y < BALL_RADIUS) {
          ballPos.y = BALL_RADIUS;
          ballVel.y = Math.abs(ballVel.y) * 0.36;
          ballVel.x *= 0.76;
          ballVel.z *= 0.76;
        }
        motes = stepMotes(motes, dt);
        trailK = 1;
        trailAlpha = Math.max(0, 1 - afterT / 0.55);
        if (afterT >= RESET_AFTER_S) {
          resetPieces(pieces);
          motes = [];
          trailAlpha = 0;
          shake = 0;
          ballVisible = false;
          phase = "idle";
          draw();
          scheduleAuto(AUTO_GAP_MS);
          return;
        }
      }

      draw();
      if (alive && rafId === 0) rafId = requestAnimationFrame(tick);
    };

    const bowlNow = () => {
      if (!alive) return;
      if (reduced) {
        poseFallen(pieces);
        ballVisible = true;
        ballPos = vec(0.32, BALL_RADIUS, 8.74);
        ballSpin = 1.4;
        trailAlpha = 0;
        phase = "posed";
        registerWicket(false);
        draw();
        return;
      }
      startBowl();
    };

    bowlRef.current = bowlNow;

    resize();
    if (reduced) {
      resetPieces(pieces);
      ballVisible = true;
      ballPos = ballAt(0.38);
      ballSpin = 0.8;
      trailAlpha = 0;
      phase = "idle";
      draw();
    } else {
      resetPieces(pieces);
      ballVisible = false;
      phase = "idle";
      draw();
    }

    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            resize();
            draw();
          })
        : null;
    ro?.observe(stage);

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        (entries) => {
          if (!alive) return;
          const nextVisible = entries.some((entry) => entry.isIntersecting);
          if (nextVisible === visible) return;
          visible = nextVisible;
          if (visible) {
            if (reduced) {
              draw();
              return;
            }
            if (phase === "idle") {
              draw();
              scheduleAuto(INITIAL_BOWL_MS);
            } else {
              startLoop();
            }
          } else {
            clearAuto();
            if (rafId) {
              cancelAnimationFrame(rafId);
              rafId = 0;
            }
          }
        },
        { threshold: 0.2 },
      );
      io.observe(stage);
    } else {
      visible = true;
      if (!reduced) scheduleAuto(INITIAL_BOWL_MS);
    }

    return () => {
      alive = false;
      clearAuto();
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
      io?.disconnect();
      calloutRef.current?.classList.remove(styles.callOn);
      bowlRef.current = () => {};
    };
  }, [reduced]);

  return (
    <section className={styles.deliverySection} aria-labelledby="delivery-title">
      <div className={`panel panel-flush ${styles.deliveryPanel}`}>
        <div className={styles.deliveryCopy}>
          <span className="eyebrow">Interactive · Delivery lab</span>
          <h2 id="delivery-title" className={styles.deliveryTitle}>
            Bowl a delivery.
          </h2>
          <p className={styles.deliveryText}>
            A seam-up red ball from release to bounce to the stumps. Knock them over, watch the bails scatter, and keep
            the wicket count climbing.
          </p>
          <div className={styles.deliveryActions}>
            <Button type="button" variant="primary" size="md" onClick={() => bowlRef.current()}>
              Bowl a delivery
            </Button>
            <span className="caption-2 faint">Auto-bowls while in view.</span>
          </div>
          <span className="sr-only" role="status" aria-live="polite">
            {announcement}
          </span>
        </div>

        <div ref={stageRef} className={styles.stage}>
          <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
          <div className={styles.tally}>
            <span className={styles.tallyNum}>{wickets}</span>
            <span className={styles.tallyLabel}>{wickets === 1 ? "wicket taken" : "wickets taken"}</span>
          </div>
          <span ref={calloutRef} className={styles.callout} aria-hidden="true">
            Bowled!
          </span>
        </div>
      </div>
    </section>
  );
}
