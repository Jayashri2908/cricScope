"use client";

import { useRef } from "react";

export type TabItem = { id: string; label: string; badge?: string | number };

export type TabsProps = {
  tabs: TabItem[];
  active: string;
  onChange: (id: string) => void;
  ariaLabel?: string;
};

/**
 * Controlled underline tabs (cyan indicator, scaleX animation).
 * Arrow-key navigation included; pair with URL state on pages that need it.
 */
export function Tabs({ tabs, active, onChange, ariaLabel = "Sections" }: TabsProps) {
  const listRef = useRef<HTMLDivElement>(null);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const idx = tabs.findIndex((t) => t.id === active);
    if (idx === -1) return;
    e.preventDefault();
    const next = e.key === "ArrowRight" ? (idx + 1) % tabs.length : (idx - 1 + tabs.length) % tabs.length;
    onChange(tabs[next].id);
    const el = listRef.current?.querySelectorAll<HTMLElement>(".tab")[next];
    el?.focus();
  }

  return (
    <div className="tabs" role="tablist" aria-label={ariaLabel} ref={listRef} onKeyDown={onKeyDown}>
      {tabs.map((t) => {
        const isActive = t.id === active;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            className={`tab ${isActive ? "tab-active" : ""}`.trim()}
            onClick={() => onChange(t.id)}
          >
            {t.label}
            {t.badge !== undefined ? (
              <span className="caption-3 muted" style={{ marginLeft: 6 }}>
                {t.badge}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
