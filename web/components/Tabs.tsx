"use client";

import { useRef } from "react";

export type TabItem = { id: string; label: string; badge?: string | number };

export type TabsProps = {
  tabs: TabItem[];
  active: string;
  onChange: (id: string) => void;
  ariaLabel?: string;
  /** Prefix for tab and panel ids, so controls can wire up aria-controls. */
  idPrefix?: string;
};

/** Id for a tab button; pair with tabPanelId on the panel that shows its content. */
export function tabId(prefix: string, id: string): string {
  return `${prefix}-tab-${id}`;
}

/** Id for the tab panel controlled by a Tabs instance. */
export function tabPanelId(prefix: string): string {
  return `${prefix}-panel`;
}

/**
 * Controlled underline tabs (azure indicator, scaleX animation).
 * Arrow/Home/End keyboard navigation included; pair with URL state on pages
 * that need it. The active label is announced through a polite live region.
 * Render one tabpanel per Tabs instance using tabPanelId(idPrefix) and
 * aria-labelledby={tabId(idPrefix, active)}.
 */
export function Tabs({
  tabs,
  active,
  onChange,
  ariaLabel = "Sections",
  idPrefix = "tabs",
}: TabsProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const activeTab = tabs.find((t) => t.id === active);

  function focusTab(index: number) {
    onChange(tabs[index].id);
    const el = listRef.current?.querySelectorAll<HTMLElement>(".tab")[index];
    el?.focus();
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (tabs.length === 0) return;
    const idx = tabs.findIndex((t) => t.id === active);
    if (idx === -1) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      focusTab((idx - 1 + tabs.length) % tabs.length);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      focusTab((idx + 1) % tabs.length);
    } else if (e.key === "Home") {
      e.preventDefault();
      focusTab(0);
    } else if (e.key === "End") {
      e.preventDefault();
      focusTab(tabs.length - 1);
    }
  }

  return (
    <>
      <div className="tabs" role="tablist" aria-label={ariaLabel} ref={listRef} onKeyDown={onKeyDown}>
        {tabs.map((t) => {
          const isActive = t.id === active;
          return (
            <button
              key={t.id}
              id={tabId(idPrefix, t.id)}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={tabPanelId(idPrefix)}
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
      <span className="sr-only" role="status" aria-live="polite">
        {activeTab ? `${activeTab.label} section` : ""}
      </span>
    </>
  );
}
