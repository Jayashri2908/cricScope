"use client";

import { useInView, useReducedMotion } from "./hooks";

/**
 * Tagline reveal — large type that starts at ~30% opacity and resolves
 * word by word in reading order when the section scrolls into view.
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
            <span
              key={`${li}-${wi}`}
              className="word"
              style={
                reduced || !inView
                  ? undefined
                  : { transitionDelay: `${delay}ms`, display: "inline-block" }
              }
            >
              {word}
              {wi < words.length - 1 ? "\u00A0" : ""}
            </span>
          );
        });
        // Word-spacing per line, line breaks preserved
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
