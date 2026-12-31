import type { ComponentProps, ElementType, ReactNode } from "react";

type PanelOwnProps = {
  /** Heading rendered inside the panel (title-3 + caption hint). */
  title?: ReactNode;
  hint?: ReactNode;
  /** Right-aligned actions for the header row. */
  actions?: ReactNode;
  /** Heading level for the panel title; defaults to h2 (page-section level). */
  headingLevel?: 2 | 3 | 4;
  /** Visual level: 1 = primary surface (default), 2 = nested surface. */
  level?: 1 | 2;
  /** Focal cards get a subtle azure sheen + elevation for lead content. */
  tone?: "default" | "focal";
  /** Remove padding (for full-bleed tables/charts inside). */
  flush?: boolean;
  as?: ElementType;
  className?: string;
  children?: ReactNode;
};

export type PanelProps = PanelOwnProps & Omit<ComponentProps<"div">, keyof PanelOwnProps>;

/**
 * Glass-free flat dark card — the base surface for every section.
 * Renders an optional header (title + hint + actions) then children.
 */
export function Panel({
  title,
  hint,
  actions,
  headingLevel = 2,
  level = 1,
  tone = "default",
  flush = false,
  as,
  className = "",
  children,
  ...rest
}: PanelProps) {
  const Tag = (as ?? "div") as ElementType;
  const Heading = `h${headingLevel}` as ElementType;
  const classes = [
    level === 2 ? "panel-2" : "panel",
    tone === "focal" && level === 1 ? "panel-focal" : "",
    flush ? "panel-flush" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const header = title || actions ? (
    <div className="spread panel-head" style={{ marginBottom: 16, padding: flush ? "16px 16px 0" : 0 }}>
      <div className="stack-4">
        {title ? <Heading className="title-3">{title}</Heading> : null}
        {hint ? <p className="caption-4 faint">{hint}</p> : null}
      </div>
      {actions ? <div className="row-8 panel-actions">{actions}</div> : null}
    </div>
  ) : null;

  return (
    <Tag className={classes} {...rest}>
      {header}
      {children}
    </Tag>
  );
}
