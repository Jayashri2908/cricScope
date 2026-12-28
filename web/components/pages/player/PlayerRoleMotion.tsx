import styles from "./player-role.module.css";

export type HeroRole = "batting" | "bowling" | "allrounder";

/** Map a profile kind to one of the three animated stage rhythms. */
export function heroRole(kind?: string): HeroRole {
  if (kind === "bowling") return "bowling";
  if (kind === "allrounder") return "allrounder";
  return "batting";
}

function BatterArt() {
  return (
    <svg
      className={styles.roleSvg}
      viewBox="0 0 248 292"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      focusable="false"
    >
      {/* Crease lines along the bottom of the stage */}
      <g className={styles.creases}>
        <line x1="22" y1="274" x2="226" y2="274" />
        <line x1="58" y1="285" x2="190" y2="285" />
      </g>

      {/* Dotted ball trails: incoming delivery and hit toward the rope */}
      <path
        className={`${styles.trail} ${styles.trailIn}`}
        d="M 232 126 Q 182 170 100 208"
        pathLength={1}
        fill="none"
      />
      <path
        className={`${styles.trail} ${styles.trailOut}`}
        d="M 100 208 Q 150 128 232 52"
        pathLength={1}
        fill="none"
      />

      {/* Swinging bat, pivoting at the batter's hands */}
      <g className={styles.batterBat}>
        <line className={styles.batHandle} x1="0" y1="7" x2="0" y2="-32" />
        <rect className={styles.batBlade} x="-5.5" y="-62" width="11" height="31" rx="3.5" />
      </g>

      {/* Ball travelling in, making contact, then clearing the rope */}
      <g className={styles.batterBall}>
        <circle className={styles.ballHalo} r="10" />
        <circle className={styles.ballDot} r="4.6" />
        <path className={styles.ballSeam} d="M -2.8 -3.5 Q 1.3 0 -2.8 3.5" />
      </g>

      {/* Boundary flash around the stage edge when the ball reaches the rope */}
      <rect className={styles.boundaryFlash} x="1" y="1" width="246" height="290" rx="21" />
    </svg>
  );
}

function BowlerArt() {
  return (
    <svg
      className={styles.roleSvg}
      viewBox="0 0 248 292"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      focusable="false"
    >
      {/* Run-up dashes streaming toward the crease */}
      <path
        className={styles.runupTrail}
        d="M 14 144 L 56 196"
        pathLength={1}
        fill="none"
      />

      {/* Release ripple where the ball leaves the hand */}
      <circle className={styles.ripple} cx="56" cy="196" r="7" />
      <circle className={`${styles.ripple} ${styles.rippleB}`} cx="56" cy="196" r="7" />

      {/* Bowler's-end stumps in the lower-left corner */}
      <g className={styles.stumps}>
        <line x1="26" y1="244" x2="26" y2="278" />
        <line x1="33" y1="243" x2="33" y2="278" />
        <line x1="40" y1="244" x2="40" y2="278" />
        <line className={styles.bail} x1="23.5" y1="243" x2="31.2" y2="243" />
        <line className={styles.bail} x1="34.8" y1="243" x2="42.5" y2="243" />
      </g>

      {/* Seam ball spinning up and away after release */}
      <g className={styles.seamBall}>
        <circle className={styles.ballHalo} r="11" />
        <circle className={styles.ballDot} r="6.2" />
        <path className={styles.ballSeam} d="M -3.6 -4.6 Q 1.8 0 -3.6 4.6" />
      </g>
    </svg>
  );
}

/**
 * Role-specific motion layer rendered on top of the hero stage (photo or
 * crest). Purely decorative: batters get a swinging bat, ball trail and
 * boundary pulse; bowlers get run-up dashes, stumps, a release ripple and a
 * spinning seam ball. All-rounders alternate between the two rhythms.
 */
export function PlayerRoleMotion({ kind }: { kind?: string }) {
  const role = heroRole(kind);

  return (
    <div className={styles.stageRole} aria-hidden="true">
      {role === "bowling" ? (
        <BowlerArt />
      ) : role === "allrounder" ? (
        <>
          <div className={`${styles.rolePhase} ${styles.phaseA}`}>
            <BatterArt />
          </div>
          <div className={`${styles.rolePhase} ${styles.phaseB}`}>
            <BowlerArt />
          </div>
        </>
      ) : (
        <BatterArt />
      )}
    </div>
  );
}
