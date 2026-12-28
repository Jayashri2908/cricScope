"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "./hooks";
import styles from "./cricket-loader.module.css";

const DEFAULT_STEPS = [
  "Waking the ball-by-ball database",
  "Reading 6,293 matches",
  "Shaping career and phase splits",
  "Drawing the charts",
  "Almost ready",
];

export type CricketLoaderProps = {
  /** Main line shown in the copy column. */
  label?: string;
  /** Rotating status lines; the last one holds until loading finishes. */
  steps?: readonly string[];
  /** Small supporting line under the progress bar. */
  caption?: string;
  className?: string;
};

/**
 * Themed cricket loading panel for the DuckDB waits (10–15s on first load).
 *
 * Left: a small top-down pitch where the field draws in, the ball comes down
 * the pitch and the bat swings through it. Right: status copy and a progress
 * bar. Pure SVG + CSS animation, themed with CSS variables, and collapsed to a
 * still frame under prefers-reduced-motion.
 */
export function CricketLoader({
  label = "Preparing the CricScope database",
  steps = DEFAULT_STEPS,
  caption,
  className = "",
}: CricketLoaderProps) {
  const reduced = useReducedMotion();
  const [stepIndex, setStepIndex] = useState(0);
  const safeSteps = steps.length > 0 ? steps : DEFAULT_STEPS;

  useEffect(() => {
    setStepIndex(0);
  }, [label, steps]);

  useEffect(() => {
    if (safeSteps.length <= 1) return;
    const delay = reduced ? 3200 : 1900;
    const timer = window.setInterval(() => {
      setStepIndex((current) => Math.min(current + 1, safeSteps.length - 1));
    }, delay);
    return () => window.clearInterval(timer);
  }, [safeSteps.length, reduced]);

  const step = safeSteps[Math.min(stepIndex, safeSteps.length - 1)];

  return (
    <div className={`${styles.loader} ${className}`.trim()} data-cricket-loader>
      <div className={styles.art} aria-hidden="true">
        <svg
          className={styles.artSvg}
          viewBox="0 0 440 176"
          preserveAspectRatio="xMidYMid meet"
          focusable="false"
        >
          <g className={styles.artField}>
            <ellipse className={styles.fieldGlow} cx="220" cy="88" rx="184" ry="70" />
            <ellipse
              className={styles.fieldRing}
              cx="220"
              cy="88"
              rx="176"
              ry="66"
              pathLength={1}
            />
            <ellipse className={styles.fieldInner} cx="220" cy="88" rx="118" ry="44" />
            <circle className={styles.fielderDot} cx="112" cy="66" r="2.4" />
            <circle className={styles.fielderDot} cx="316" cy="118" r="2.4" />
            <circle className={styles.fielderDot} cx="232" cy="30" r="2.4" />
            <circle className={styles.fielderDot} cx="176" cy="138" r="2.4" />
          </g>

          <g className={styles.artPitch}>
            <polygon className={styles.pitchFill} points="209,42 231,42 246,150 194,150" />
            <polygon
              className={styles.pitchEdge}
              points="209,42 231,42 246,150 194,150"
              pathLength={1}
            />
            <line className={styles.crease} x1="202" y1="55" x2="238" y2="55" />
            <line className={styles.crease} x1="198" y1="137" x2="242" y2="137" />
            <line className={styles.lengthMark} x1="211" y1="104" x2="229" y2="104" />
            <line className={styles.scan} x1="196" y1="88" x2="244" y2="88" />
          </g>

          {/* Bowler's end stumps */}
          <g className={styles.stumps}>
            <line x1="216.5" y1="47" x2="216.5" y2="57" />
            <line x1="220" y1="46" x2="220" y2="57" />
            <line x1="223.5" y1="47" x2="223.5" y2="57" />
            <line className={styles.bail} x1="214.5" y1="46" x2="218.6" y2="46" />
            <line className={styles.bail} x1="221.4" y1="46" x2="225.5" y2="46" />
          </g>

          <path
            className={styles.deliveryPath}
            d="M220 45 Q 227 84 219 100 T 234 123"
            pathLength={1}
            fill="none"
          />

          {/* Batting end stumps */}
          <g className={styles.stumps}>
            <line x1="213" y1="123" x2="213" y2="140" />
            <line x1="220" y1="122" x2="220" y2="140" />
            <line x1="227" y1="123" x2="227" y2="140" />
            <line className={styles.bail} x1="210.5" y1="122" x2="218" y2="122" />
            <line className={styles.bail} x1="222" y1="122" x2="229.5" y2="122" />
          </g>

          <circle className={styles.impact} cx="234" cy="123" r="4" />

          <g className={styles.bat}>
            <line className={styles.batHandle} x1="0" y1="6" x2="0" y2="-34" />
            <rect className={styles.batBlade} x="-6" y="-66" width="12" height="33" rx="4" />
          </g>

          <g transform="translate(220 44)">
            <g className={styles.ballMove}>
              <circle className={styles.ballGlow} r="10" />
              <circle className={styles.ball} r="4.4" />
              <path className={styles.ballSeam} d="M -2.7 -3.4 Q 1.2 0 -2.7 3.4" />
            </g>
          </g>
        </svg>
      </div>

      <div className={styles.copy}>
        <span className={styles.kicker}>CricScope · loading</span>
        <strong className={styles.label}>{label}</strong>
        <span className={styles.stepRow} aria-hidden="true">
          <span className={styles.stepDot} />
          <span key={stepIndex} className={styles.step}>
            {step}
          </span>
        </span>
        <span className={styles.progress} aria-hidden="true">
          <span className={styles.progressFill} />
        </span>
        {caption ? <span className={styles.caption}>{caption}</span> : null}
      </div>
    </div>
  );
}
