"use client";

import { useCallback, useRef, type PointerEvent } from "react";
import { useReducedMotion } from "@/components/hooks";
import type { PlayerMedia } from "@/lib/player-media";
import { PlayerRoleMotion } from "./PlayerRoleMotion";
import styles from "./player-hero.module.css";

/**
 * Animated hero stage used by every player profile.
 *
 * When an openly licensed, background-free portrait exists it floats on the
 * stage with a credit link. Otherwise the same stage renders a generated
 * CricScope crest from the player's monogram and shirt number, so all 19,000+
 * players get the same animated hero without inventing photographs.
 *
 * A role-specific motion layer (batting, bowling, or alternating for
 * all-rounders) is drawn above the photo/crest, so every profile also moves
 * the way that player plays. Everything is CSS driven; pointer movement adds a
 * light tilt and parallax on hover-capable devices, and the whole motion set
 * collapses to a still pose under prefers-reduced-motion.
 */
export function PlayerHeroStage({
  photo,
  monogram,
  shirtNumber,
  kind,
}: {
  photo?: PlayerMedia;
  monogram: string;
  shirtNumber?: number;
  kind?: string;
}) {
  const stageRef = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();

  const handleMove = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      if (reduced || event.pointerType === "touch") return;
      const stage = stageRef.current;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = (event.clientX - rect.left) / rect.width - 0.5;
      const ny = (event.clientY - rect.top) / rect.height - 0.5;
      stage.style.setProperty("--ry", `${(nx * 9).toFixed(2)}deg`);
      stage.style.setProperty("--rx", `${(-ny * 7).toFixed(2)}deg`);
      stage.style.setProperty("--px", `${(-nx * 9).toFixed(2)}px`);
      stage.style.setProperty("--py", `${(-ny * 5).toFixed(2)}px`);
      stage.style.setProperty("--wx", `${(nx * 11).toFixed(2)}px`);
      stage.style.setProperty("--wy", `${(ny * 5).toFixed(2)}px`);
    },
    [reduced],
  );

  const reset = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    stage.style.setProperty("--ry", "0deg");
    stage.style.setProperty("--rx", "0deg");
    stage.style.setProperty("--px", "0px");
    stage.style.setProperty("--py", "0px");
    stage.style.setProperty("--wx", "0px");
    stage.style.setProperty("--wy", "0px");
  }, []);

  return (
    <figure
      ref={stageRef}
      className={`${styles.heroStage} ${photo ? "" : styles.heroStageCrest}`.trim()}
      data-kind={kind ?? "batting"}
      onPointerMove={handleMove}
      onPointerLeave={reset}
      onPointerCancel={reset}
    >
      <span className={styles.stageWatermark} aria-hidden="true">
        {shirtNumber ?? monogram}
      </span>
      <span className={styles.stageGlow} aria-hidden="true" />
      <span className={styles.stageRing} aria-hidden="true" />
      <span className={styles.stageRingInner} aria-hidden="true" />
      <div className={styles.stageFloat} aria-hidden="true">
        <div className={styles.stageParallax}>
          {photo ? (
            <img
              className={styles.stagePhoto}
              src={photo.src}
              alt=""
              width={568}
              height={668}
              draggable={false}
              decoding="async"
            />
          ) : (
            <div className={styles.stageCrest}>
              <span className={styles.stageCrestSeam} />
              <span className={styles.stageCrestMonogram}>{monogram}</span>
              {shirtNumber !== undefined ? (
                <span className={styles.stageCrestNumber}>{shirtNumber}</span>
              ) : null}
            </div>
          )}
        </div>
      </div>
      <PlayerRoleMotion kind={kind} />
      <span className={styles.stageSweep} aria-hidden="true" />
      <figcaption
        className={`${styles.stageCredit} ${photo ? "" : styles.stageCreditStatic}`.trim()}
      >
        {photo ? (
          <a
            href={photo.sourceUrl}
            target="_blank"
            rel="noreferrer"
            title={`${photo.alt} — ${photo.credit}, ${photo.license}`}
          >
            Photo: {photo.credit} · {photo.license}
          </a>
        ) : (
          <span>CricScope crest</span>
        )}
      </figcaption>
    </figure>
  );
}
