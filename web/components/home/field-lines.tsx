"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "../hooks";
import styles from "./field-lines.module.css";

const TAU = Math.PI * 2;
const DRAW_SECONDS = 4;
const REDUCED_TIME = 6;

/**
 * Decorative field-lines visual for the home hero.
 * Canvas 2D only: fills the hero's right-hand column on desktop and stacks
 * below the copy on narrow screens, so it never overlaps text. The outer
 * circle, dashed inner ring, a pitch rectangle and crease lines draw in over
 * four seconds. After that an accent sweep orbits the outer ring, the dashed
 * ring counter-rotates and a marker scans the pitch, so it keeps moving while
 * it is visible.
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
      const pixelWidth = Math.round(width * dpr);
      const pixelHeight = Math.round(height * dpr);
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const radius = Math.min(width * 0.45, height * 0.6);
      const progress = Math.min(time / DRAW_SECONDS, 1);
      const arc = TAU * progress;
      const lineScale = Math.min(Math.max(radius / 150, 0.9), 1.35);
      ctx.save();
      ctx.translate(width * 0.5, height * 0.5);
      ctx.scale(1, 0.72);
      ctx.rotate(time * 0.03);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Soft outer glow + main outer ring.
      ctx.strokeStyle = "rgba(77, 159, 255, 0.1)";
      ctx.lineWidth = 9 * lineScale;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, arc);
      ctx.stroke();

      ctx.strokeStyle = "rgba(77, 159, 255, 0.58)";
      ctx.lineWidth = 1.6 * lineScale;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, arc);
      ctx.stroke();

      // Dashed inner ring, counter-rotating against the slow base rotation.
      ctx.save();
      ctx.rotate(-time * 0.18);
      ctx.strokeStyle = "rgba(77, 159, 255, 0.36)";
      ctx.lineWidth = 1.3 * lineScale;
      ctx.setLineDash([4 * lineScale, 9 * lineScale]);
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.56, 0, arc);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Pitch rectangle, creases and a scanning marker.
      const pitchHeight = radius * 0.48 * progress;
      const pitchWidth = radius * 0.17;
      if (pitchHeight > 1) {
        ctx.fillStyle = "rgba(77, 159, 255, 0.055)";
        ctx.fillRect(-pitchWidth / 2, -pitchHeight / 2, pitchWidth, pitchHeight);
        ctx.strokeStyle = "rgba(77, 159, 255, 0.6)";
        ctx.lineWidth = 1.5 * lineScale;
        ctx.strokeRect(-pitchWidth / 2, -pitchHeight / 2, pitchWidth, pitchHeight);

        ctx.strokeStyle = "rgba(77, 159, 255, 0.48)";
        ctx.lineWidth = 1.2 * lineScale;
        ctx.beginPath();
        for (const side of [-0.34, 0.34]) {
          const y = pitchHeight * side;
          ctx.moveTo(-pitchWidth * 0.62, y);
          ctx.lineTo(pitchWidth * 0.62, y);
        }
        ctx.stroke();

        if (progress > 0.6) {
          const scanY = Math.sin(time * 1.15) * pitchHeight * 0.32;
          const scan = Math.min((progress - 0.6) / 0.4, 1);
          ctx.strokeStyle = `rgba(186, 230, 253, ${0.52 * scan})`;
          ctx.lineWidth = 1.4 * lineScale;
          ctx.beginPath();
          ctx.moveTo(-pitchWidth * 0.42, scanY);
          ctx.lineTo(pitchWidth * 0.42, scanY);
          ctx.stroke();
          ctx.fillStyle = `rgba(186, 230, 253, ${0.75 * scan})`;
          for (const x of [-pitchWidth * 0.42, pitchWidth * 0.42]) {
            ctx.beginPath();
            ctx.arc(x, scanY, 2 * lineScale, 0, TAU);
            ctx.fill();
          }
        }
      }

      // Orbiting sweep with a fading tail; only once the ring is drawn.
      const sweep = Math.min(Math.max((progress - 0.8) / 0.2, 0), 1);
      if (sweep > 0) {
        const head = (time * 0.5) % TAU;
        const tail = 1.12;
        const segments = 28;
        ctx.lineWidth = 2.3 * lineScale;
        for (let i = 0; i < segments; i += 1) {
          const t0 = i / segments;
          const t1 = (i + 1) / segments;
          const a0 = (((head - tail * (1 - t0)) % TAU) + TAU) % TAU;
          let a1 = (((head - tail * (1 - t1)) % TAU) + TAU) % TAU;
          if (a1 < a0) a1 += TAU;
          const alpha = (0.05 + 0.56 * Math.pow(t0, 2.2)) * sweep;
          ctx.strokeStyle = `rgba(124, 188, 255, ${alpha})`;
          ctx.beginPath();
          ctx.arc(0, 0, radius, a0, a1);
          ctx.stroke();
        }

        const hx = Math.cos(head) * radius;
        const hy = Math.sin(head) * radius;
        ctx.strokeStyle = `rgba(186, 230, 253, ${0.35 * sweep})`;
        ctx.lineWidth = 1.2 * lineScale;
        ctx.beginPath();
        ctx.arc(hx, hy, 7 * lineScale, 0, TAU);
        ctx.stroke();
        ctx.save();
        ctx.shadowColor = "rgba(77, 159, 255, 0.95)";
        ctx.shadowBlur = 14 * lineScale;
        ctx.fillStyle = `rgba(224, 242, 254, ${sweep})`;
        ctx.beginPath();
        ctx.arc(hx, hy, 3.2 * lineScale, 0, TAU);
        ctx.fill();
        ctx.restore();
      }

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
