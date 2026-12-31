"use client";

import { Fragment } from "react";
import { useInView, useReducedMotion } from "./hooks";

/**
 * Tagline reveal — large type stays at full opacity and resolves word by
 * word from --text-2 to --text-1 when the section scrolls into view.
 * Reduced motion renders the final text immediately.
 */
export function TaglineReveal({ lines }: { lines: string[] }) {
  const reduced = useReducedMotion();
  const { ref, inView } = useInView<HTMLParagraphElement>("0px 0px -20% 0px");
  let wordIndex = 0;

  return (
    <p
      ref={ref}
      className={`word-reveal heading-2 ${inView || reduced ? "is-in" : ""}`}
      style={{ maxWidth: 680 }}
    >
      {lines.map((line, li) => {
        const words = line.split(" ");
        const nodes = words.map((word, wi) => {
          const delay = reduced ? 0 : Math.min(wordIndex * 45, 480);
          wordIndex += 1;
          return (
            <Fragment key={`${li}-${wi}`}>
              <span
                className="word"
                style={
                  reduced || !inView
                    ? undefined
                    : { transitionDelay: `${delay}ms`, display: "inline-block" }
                }
              >
                {word}
              </span>
              {/* A real space (outside the inline-block) keeps wrap opportunities at narrow widths. */}
              {wi < words.length - 1 ? " " : ""}
            </Fragment>
          );
        });
        // Explicit line breaks preserved per line
        return (
          <span key={li}>
            {nodes}
            {li < lines.length - 1 ? <br /> : null}
          </span>
        );
      })}
    </p>
  );
}
