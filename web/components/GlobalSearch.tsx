"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowCounterClockwise,
  MagnifyingGlass,
  WarningCircle,
  X,
} from "@phosphor-icons/react/dist/ssr";
import { searchPlayers } from "@/lib/data";
import type { PlayerSummary } from "@/lib/types";
import { fmtInt } from "@/lib/format";
import { PlayerAvatar } from "./PlayerAvatar";
import { SearchInput } from "./SearchInput";
import { Skeleton } from "./States";
import { useData, useDebouncedValue } from "./hooks";

const OPTION_PREFIX = "global-search-opt-";

type GlobalSearchProps = {
  /** Called before the palette opens, so the nav can close its mobile menu. */
  onOpen?: () => void;
};

/**
 * Global player search — a compact nav trigger plus a command-palette dialog.
 * Opens from the nav button or Ctrl/Cmd+K, searches every Cricsheet identity
 * through the same cached searchPlayers() query as the Home search panel.
 */
export function GlobalSearch({ onOpen }: GlobalSearchProps) {
  const router = useRouter();
  const pathname = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const debounced = useDebouncedValue(query, 200);
  const trimmed = debounced.trim();

  const { data, loading, error, reload } = useData<PlayerSummary[]>(
    () => (open ? searchPlayers(trimmed) : Promise.resolve([])),
    [open, trimmed],
  );

  const results = open ? (data ?? []) : [];

  const closePalette = useCallback((restoreFocus = true) => {
    setOpen(false);
    setQuery("");
    if (restoreFocus) {
      window.requestAnimationFrame(() => triggerRef.current?.focus());
    }
  }, []);

  const openPalette = useCallback(() => {
    onOpen?.();
    setOpen(true);
  }, [onOpen]);

  // Route changes close the palette and clear the query.
  useEffect(() => {
    setOpen(false);
    setQuery("");
  }, [pathname]);

  // Ctrl/Cmd+K toggles the palette from anywhere in the app.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (open) closePalette();
        else openPalette();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, closePalette, openPalette]);

  // Lock body scroll, focus the input, close on Escape and keep Tab inside.
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const frame = window.requestAnimationFrame(() => {
      document.getElementById("global-player-search")?.focus();
    });

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closePalette();
        return;
      }
      if (event.key !== "Tab") return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusables = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]):not([tabindex="-1"]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null);
      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !dialog.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !dialog.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKey);
    return () => {
      window.cancelAnimationFrame(frame);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, closePalette]);

  // Reset the highlighted option whenever the result set changes.
  useEffect(() => {
    setActiveIndex(0);
  }, [data, trimmed, open]);

  // Keep the highlighted option visible in the scrollable list.
  useEffect(() => {
    if (!open) return;
    const row = results[activeIndex];
    if (!row) return;
    document
      .getElementById(`${OPTION_PREFIX}${row.id}`)
      ?.scrollIntoView({ block: "nearest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex, open, data]);

  function selectPlayer(row: PlayerSummary) {
    setOpen(false);
    setQuery("");
    router.push(`/player?player=${encodeURIComponent(row.id)}`);
  }

  function onInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    const count = results.length;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (count > 0) setActiveIndex((index) => (index + 1) % count);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (count > 0) setActiveIndex((index) => (index - 1 + count) % count);
    } else if (event.key === "Home") {
      if (count > 0) {
        event.preventDefault();
        setActiveIndex(0);
      }
    } else if (event.key === "End") {
      if (count > 0) {
        event.preventDefault();
        setActiveIndex(count - 1);
      }
    } else if (event.key === "Enter") {
      const row = results[activeIndex];
      if (row && !loading) {
        event.preventDefault();
        selectPlayer(row);
      }
    }
  }

  const activeRow = results[activeIndex];
  const activeOptionId = activeRow ? `${OPTION_PREFIX}${activeRow.id}` : undefined;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="nav-search-btn"
        aria-label="Search players"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-keyshortcuts="Control+K Meta+K"
        title="Search players (Ctrl K)"
        onClick={() => (open ? closePalette() : openPalette())}
      >
        <MagnifyingGlass size={16} weight="bold" aria-hidden />
      </button>

      {open
        ? createPortal(
            <div
              className="palette-backdrop"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) closePalette();
              }}
            >
              <div
                ref={dialogRef}
                className="palette"
                role="dialog"
                aria-modal="true"
                aria-labelledby="global-search-title"
              >
                <h2 id="global-search-title" className="sr-only">
                  Search players
                </h2>

                <div className="palette-search-row">
                  <div className="palette-search">
                    <SearchInput
                      id="global-player-search"
                      value={query}
                      onChange={setQuery}
                      placeholder="Search players by name…"
                      ariaLabel="Search players by name"
                      large
                      autoFocus
                      role="combobox"
                      aria-expanded={open}
                      aria-controls="global-search-results"
                      aria-autocomplete="list"
                      aria-activedescendant={activeOptionId}
                      onKeyDown={onInputKeyDown}
                    />
                  </div>
                  <button
                    type="button"
                    className="palette-close"
                    onClick={() => closePalette()}
                    aria-label="Close search"
                  >
                    <X size={18} weight="bold" aria-hidden />
                  </button>
                </div>

                <div className="palette-body">
                  <div className="palette-head">
                    <span className="palette-head-label">
                      {trimmed ? (
                        <>
                          Results for “<span className="palette-query">{trimmed}</span>”
                        </>
                      ) : (
                        "Top players by matches"
                      )}
                    </span>
                    {!loading && !error ? (
                      <span className="palette-count">
                        {results.length} {results.length === 1 ? "player" : "players"}
                      </span>
                    ) : null}
                  </div>

                  {loading ? (
                    <div
                      className="palette-list"
                      role="status"
                      aria-live="polite"
                      aria-busy="true"
                      aria-label="Searching players"
                    >
                      <span className="sr-only">Searching players…</span>
                      {[0, 1, 2, 3, 4].map((index) => (
                        <div className="palette-option" key={index} aria-hidden="true">
                          <Skeleton style={{ width: 32, height: 32, borderRadius: 999 }} />
                          <span className="palette-option-main">
                            <Skeleton className="skeleton-text" style={{ width: "38%" }} />
                            <Skeleton className="skeleton-text" style={{ width: "56%" }} />
                          </span>
                          <Skeleton className="skeleton-text palette-option-stats" style={{ width: 92 }} />
                        </div>
                      ))}
                    </div>
                  ) : error ? (
                    <div className="palette-msg" role="alert">
                      <WarningCircle size={22} weight="duotone" aria-hidden />
                      <p className="body-6 muted">{error}</p>
                      <button type="button" className="quick-link" onClick={reload}>
                        <ArrowCounterClockwise size={14} weight="bold" aria-hidden />
                        Try again
                      </button>
                    </div>
                  ) : results.length === 0 ? (
                    <div className="palette-msg">
                      <MagnifyingGlass size={22} weight="duotone" aria-hidden />
                      <p className="title-4">No players matched</p>
                      <p className="caption-2 muted">
                        “{trimmed}” does not match any player name in the database. Check the
                        spelling or try a shorter fragment.
                      </p>
                    </div>
                  ) : (
                    <div
                      id="global-search-results"
                      role="listbox"
                      aria-label="Player results"
                      className="palette-list"
                    >
                      {results.map((row, index) => {
                        const active = index === activeIndex;
                        return (
                          <button
                            key={row.id}
                            type="button"
                            role="option"
                            id={`${OPTION_PREFIX}${row.id}`}
                            aria-selected={active}
                            tabIndex={-1}
                            className={`palette-option${active ? " palette-option-active" : ""}`}
                            onMouseDown={(event) => event.preventDefault()}
                            onMouseEnter={() => setActiveIndex(index)}
                            onClick={() => selectPlayer(row)}
                          >
                            <PlayerAvatar name={row.name} size="sm" />
                            <span className="palette-option-main">
                              <span className="title-4 clip-text">{row.name}</span>
                              <span className="caption-4 faint clip-text">
                                {[row.country, row.team, row.role].filter(Boolean).join(" · ") ||
                                  "Cricsheet identity"}
                              </span>
                            </span>
                            <span className="palette-option-stats caption-4 muted num">
                              {fmtInt(row.matches)} mat · {fmtInt(row.runs)} runs
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="palette-foot">
                  <span>
                    <kbd>↑</kbd>
                    <kbd>↓</kbd> Navigate
                  </span>
                  <span>
                    <kbd>↵</kbd> Open
                  </span>
                  <span>
                    <kbd>Esc</kbd> Close
                  </span>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
