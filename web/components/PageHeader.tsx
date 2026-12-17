import type { ReactNode } from "react";

type PageHeaderProps = {
  /** Small uppercase chip above the title (e.g. "T20 PLAYER INTELLIGENCE"). */
  eyebrow?: ReactNode;
  /** H1 — pass <br/> / <span className="accent"> for line breaks and accents. */
  title: ReactNode;
  /** Supporting copy; kept ≤ 680px wide. */
  subtitle?: ReactNode;
  /** Buttons / links under the subtitle. */
  actions?: ReactNode;
  /** Anything below the header block (KPI strips, chips). */
  children?: ReactNode;
  /** Use the silver heading gradient (hero-style). */
  gradient?: boolean;
};

/** Hero primitive for every page: eyebrow chip, H1, subtitle, actions. */
export function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
  children,
  gradient = true,
}: PageHeaderProps) {
  return (
    <header className="hero-copy">
      {eyebrow ? <div>{eyebrow}</div> : null}
      <div className="stack-8">
        <h1 className={`heading-1 ${gradient ? "grad-text" : ""}`}>{title}</h1>
        {subtitle ? (
          <p className="body-3 muted" style={{ maxWidth: 680 }}>
            {subtitle}
          </p>
        ) : null}
      </div>
      {actions ? <div className="hero-actions">{actions}</div> : null}
      {children}
    </header>
  );
}

type SectionHeadingProps = {
  title: ReactNode;
  hint?: ReactNode;
  actions?: ReactNode;
  /** Heading level; h2 default, h3 for subsections. */
  as?: "h2" | "h3";
  id?: string;
};

/** Section title + muted hint + optional right-aligned actions. */
export function SectionHeading({ title, hint, actions, as = "h2", id }: SectionHeadingProps) {
  const Tag = as;
  return (
    <div className="spread" style={{ marginBottom: 16 }}>
      <div className="stack-4">
        <Tag id={id} className={as === "h2" ? "heading-5" : "title-2"}>
          {title}
        </Tag>
        {hint ? <p className="caption-4 faint">{hint}</p> : null}
      </div>
      {actions ? <div className="row-8">{actions}</div> : null}
    </div>
  );
}
