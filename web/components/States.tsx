"use client";

import { ArrowCounterClockwise, WarningCircle } from "@phosphor-icons/react/dist/ssr";
import type { ReactNode } from "react";
import { Button } from "./Button";

/** Shimmer block. Give it layout-shaped sizing via className/inline styles. */
export function Skeleton({
  className = "",
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) {
  return <div className={`skeleton ${className}`.trim()} style={style} aria-hidden="true" />;
}

/** A few text-shaped lines, for content placeholders. */
export function SkeletonLines({ n = 3 }: { n?: number }) {
  return (
    <div className="stack-8" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <Skeleton
          key={i}
          className="skeleton-text"
          style={{ width: i === n - 1 ? "62%" : "100%" }}
        />
      ))}
    </div>
  );
}

/** Full-panel branded loading state (used while DuckDB initialises). */
export function LoadingState({ label = "Loading" }: { label?: string }) {
  return (
    <div className="stack-8" role="status" aria-live="polite" style={{ padding: "48px 24px", alignItems: "center" }}>
      <div className="brand-mark" style={{ width: 48, height: 48, borderRadius: 14, fontSize: 18 }}>
        CS
      </div>
      <span className="caption-2 muted">{label}…</span>
    </div>
  );
}

export type ErrorStateProps = {
  title?: string;
  message?: ReactNode;
  onRetry?: () => void;
};

/** Inline error panel with optional retry. */
export function ErrorState({
  title = "Something went wrong",
  message = "We couldn't load this data. Check that the DuckDB database file exists, then try again.",
  onRetry,
}: ErrorStateProps) {
  return (
    <div className="panel stack-8" role="alert" style={{ alignItems: "flex-start" }}>
      <div className="row-8">
        <WarningCircle size={20} color="var(--rose)" weight="duotone" />
        <span className="title-3">{title}</span>
      </div>
      <p className="body-6 muted">{message}</p>
      {onRetry ? (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          <ArrowCounterClockwise size={14} weight="bold" aria-hidden />
          Try again
        </Button>
      ) : null}
    </div>
  );
}

/** Composed empty state (no search matches, no data for a filter). */
export function EmptyState({
  title,
  message,
  icon,
  action,
}: {
  title: string;
  message?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="stack-8" style={{ padding: "40px 24px", alignItems: "center", textAlign: "center" }}>
      {icon ? (
        <div className="feature-icon" style={{ marginBottom: 0 }} aria-hidden>
          {icon}
        </div>
      ) : null}
      <div className="stack-4" style={{ alignItems: "center" }}>
        <span className="title-3">{title}</span>
        {message ? <p className="body-6 muted" style={{ maxWidth: 420 }}>{message}</p> : null}
      </div>
      {action}
    </div>
  );
}
