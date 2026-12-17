import type { Metadata } from "next";
import { LinkButton } from "@/components/Button";

export const metadata: Metadata = {
  title: "Page not found",
};

/** Branded 404 — flat surface, CS mark, two recovery paths. */
export default function NotFound() {
  return (
    <div className="container section">
      <div
        className="stack-24"
        style={{ alignItems: "center", textAlign: "center", maxWidth: 680, margin: "0 auto" }}
      >
        <span
          className="brand-mark"
          aria-hidden
          style={{ width: 56, height: 56, borderRadius: 16, fontSize: 20 }}
        >
          CS
        </span>
        <div className="stack-16" style={{ alignItems: "center" }}>
          <span className="eyebrow">Error 404</span>
          <h1 className="heading-1">That page is not here.</h1>
          <p className="body-3 muted">
            The link may be old, or the page may have moved. Start from the home page, or read how
            CricScope turns Cricsheet deliveries into analysis.
          </p>
        </div>
        <div className="hero-actions" style={{ justifyContent: "center" }}>
          <LinkButton href="/" variant="primary" size="lg">
            Go to the home page
          </LinkButton>
          <LinkButton href="/about" variant="secondary" size="lg">
            About the data
          </LinkButton>
        </div>
      </div>
    </div>
  );
}
