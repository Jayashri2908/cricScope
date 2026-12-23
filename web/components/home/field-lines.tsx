"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "../hooks";
import styles from "./field-lines.module.css";

const TAU = Math.PI * 2;
const DRAW_SECONDS = 4;
const REDUCED_TIME = 6;

/**
 * Decorative field-lines backdrop for the home hero.
 * Canvas 2D only: outer circle, dashed inner ring, a pitch rectangle and
 * crease lines draw in over four seconds, then rotate very slowly.
 */
export function FieldLines() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let time = 0;
    let frame = 0;
    let last = 0;
    let visible = false;
    let alive = true;

    const draw = () => {
      if (width < 10 || height < 10) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const radius = Math.min(width * 0.45, height * 0.6);
      const progress = Math.min(time / DRAW_SECONDS, 1);

      ctx.save();
      // Two-column desktop hero: seat the pitch in the gutter between copy and spotlight.
      const desktop = window.innerWidth > 1020;
      ctx.translate(desktop ? width * 0.572 : width * 0.5, height * 0.5);
      ctx.scale(1, 0.72);
      ctx.rotate(time * 0.04);
      ctx.lineCap = "round";

      // Soft outer glow.
      ctx.strokeStyle = "rgba(45, 212, 191, 0.08)";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, TAU * progress);
      ctx.stroke();

      // Outer field ring.
      ctx.strokeStyle = "rgba(45, 212, 191, 0.3)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, TAU * progress);
      ctx.stroke();

      // Dashed inner ring.
      ctx.strokeStyle = "rgba(45, 212, 191, 0.2)";
      ctx.setLineDash([4, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.55, 0, TAU * progress);
      ctx.stroke();
      ctx.setLineDash([]);

      // Pitch rectangle and creases.
      const pitchHeight = radius * 0.44 * progress;
      ctx.strokeStyle = "rgba(45, 212, 191, 0.28)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-radius * 0.06, -pitchHeight / 2, radius * 0.12, pitchHeight);
      ctx.beginPath();
      for (const side of [-0.36, 0.36]) {
        const y = pitchHeight * side;
        ctx.moveTo(-radius * 0.09, y);
        ctx.lineTo(radius * 0.09, y);
      }
      ctx.stroke();
      ctx.restore();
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
    } else {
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
    }

    return () => {
      alive = false;
      stop();
      resize.disconnect();
    };
  }, [reduced]);

  return (
    <div className={styles.field} aria-hidden="true">
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  );
}
