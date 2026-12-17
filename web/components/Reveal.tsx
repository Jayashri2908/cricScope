"use client";

import type { ReactNode, Ref } from "react";
import { useInView, useReducedMotion } from "./hooks";

export type RevealProps = {
  children: ReactNode;
  /** Stagger delay in ms (cap at ~400ms per the motion rules). */
  delay?: number;
  className?: string;
  /** Render as a different element (section, li, …). */
  as?: "div" | "section" | "li" | "article";
};

/**
 * Scroll reveal: sections rise 32px + fade, fired once via
 * IntersectionObserver. Reduced-motion users see content immediately.
 *
 * The element is chosen with explicit branches so each intrinsic ref
 * stays correctly typed (no polymorphic ref mismatch).
 */
export function Reveal({ children, delay = 0, className = "", as = "div" }: RevealProps) {
  const reduced = useReducedMotion();
  const { ref, inView } = useInView<HTMLElement>();
  const shown = inView || reduced;
  const cls = `reveal ${shown ? "is-in" : ""} ${className}`.trim();
  const style = delay && !reduced ? { transitionDelay: `${Math.min(delay, 400)}ms` } : undefined;

  if (as === "section") {
    return (
      <section ref={ref} className={cls} style={style}>
        {children}
      </section>
    );
  }
  if (as === "article") {
    return (
      <article ref={ref} className={cls} style={style}>
        {children}
      </article>
    );
  }
  if (as === "li") {
    return (
      <li ref={ref as Ref<HTMLLIElement>} className={cls} style={style}>
        {children}
      </li>
    );
  }
  return (
    <div ref={ref as Ref<HTMLDivElement>} className={cls} style={style}>
      {children}
    </div>
  );
}
