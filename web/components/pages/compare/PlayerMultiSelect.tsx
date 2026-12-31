"use client";

/**
 * Accessible searchable multi-select (up to 3 players) for the compare page.
 * Chips with remove buttons, keyboard navigable listbox, inline feedback at
 * the cap. Options come from listPlayers() (top 250 by matches).
 */

import { PlayerAvatar } from "@/components/PlayerAvatar";
import { SearchInput } from "@/components/SearchInput";
import { X } from "@phosphor-icons/react/dist/ssr";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PlayerSummary } from "@/lib/types";
import styles from "./compare.module.css";

export type PlayerMultiSelectProps = {
  options: PlayerSummary[];
  loading: boolean;
  selectedIds: string[];
  /** Names for ids that may sit outside the option list (URL deep links). */
  nameLookup: Record<string, string>;
  max: number;
  onChange: (ids: string[]) => void;
};

export function PlayerMultiSelect({
  options,
  loading,
  selectedIds,
  nameLookup,
  max,
  onChange,
}: PlayerMultiSelectProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [capMessage, setCapMessage] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const capTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (capTimer.current) window.clearTimeout(capTimer.current);
    },
    []
  );

  const nameOf = useCallback(
    (id: string) => nameLookup[id] ?? options.find((o) => o.id === id)?.name ?? id,
    [nameLookup, options]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pool = options.filter((o) => !selectedIds.includes(o.id));
    const matches = q ? pool.filter((o) => o.name.toLowerCase().includes(q)) : pool;
    return matches.slice(0, 30);
  }, [options, query, selectedIds]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, selectedIds.length]);

  function atCap() {
    return selectedIds.length >= max;
  }

  function select(id: string) {
    if (selectedIds.includes(id)) return;
    if (atCap()) {
      setCapMessage(true);
      if (capTimer.current) window.clearTimeout(capTimer.current);
      capTimer.current = window.setTimeout(() => setCapMessage(false), 2600);
      return;
    }
    onChange([...selectedIds, id]);
    setQuery("");
    setOpen(false);
  }

  function remove(id: string) {
    onChange(selectedIds.filter((sid) => sid !== id));
    setCapMessage(false);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      setOpen(false);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActiveIndex((i) => (filtered.length === 0 ? 0 : (i + 1) % filtered.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => (filtered.length === 0 ? 0 : (i - 1 + filtered.length) % filtered.length));
    } else if (e.key === "Enter") {
      const row = filtered[activeIndex];
      if (open && row) {
        e.preventDefault();
        select(row.id);
      }
    }
  }

  return (
    <div
      ref={containerRef}
      className={styles.multi}
      onBlur={(e) => {
        if (!containerRef.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <span className="caption-3 muted" id="compare-multiselect-label">
        Players · up to three
      </span>

      {selectedIds.length > 0 ? (
        <ul className={styles.chipRow} aria-label="Selected players">
          {selectedIds.map((id) => (
            <li key={id} className={styles.chip}>
              <PlayerAvatar name={nameOf(id)} size="sm" />
              <span className="title-4 clip-text" title={nameOf(id)}>
                {nameOf(id)}
              </span>
              <button
                type="button"
                className={styles.chipRemove}
                aria-label={`Remove ${nameOf(id)}`}
                onClick={() => remove(id)}
              >
                <X size={12} weight="bold" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <div className={styles.searchWrap}>
        <SearchInput
          value={query}
          onChange={(value) => {
            setQuery(value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={atCap() ? "Remove a player to add another" : "Search the top 250 players by matches"}
          ariaLabel="Search players to compare"
          role="combobox"
          aria-expanded={open}
          aria-controls="compare-multiselect-list"
          aria-autocomplete="list"
          aria-activedescendant={
            open && filtered[activeIndex] ? `compare-opt-${filtered[activeIndex].id}` : undefined
          }
          aria-labelledby="compare-multiselect-label"
        />
      </div>

      {capMessage ? (
        <p className="caption-3" role="alert" style={{ color: "var(--amber)" }}>
          Three players are selected. Remove one to add another.
        </p>
      ) : null}

      {open ? (
        <div
          id="compare-multiselect-list"
          role="listbox"
          aria-label="Player options"
          className={styles.listPop}
        >
          {loading ? (
            <p className={`caption-2 muted ${styles.listMsg}`}>Loading the player list…</p>
          ) : filtered.length === 0 ? (
            <p className={`caption-2 muted ${styles.listMsg}`}>
              {atCap()
                ? "Three players are selected. Remove one to add another."
                : query.trim()
                  ? `No players match “${query.trim()}”. Try a shorter search.`
                  : "No players available."}
            </p>
          ) : (
            <>
              {filtered.map((row, i) => (
                <button
                  key={row.id}
                  type="button"
                  role="option"
                  id={`compare-opt-${row.id}`}
                  aria-selected={i === activeIndex}
                  disabled={atCap()}
                  className={`${styles.optionRow} ${i === activeIndex ? styles.optionActive : ""}`.trim()}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActiveIndex(i)}
                  onClick={() => select(row.id)}
                >
                  <PlayerAvatar name={row.name} size="sm" />
                  <span className="stack-4" style={{ minWidth: 0 }}>
                    <span className="title-4 clip-text" title={row.name}>
                      {row.name}
                    </span>
                    <span
                      className="caption-4 faint clip-text"
                      title={`${row.team ?? "—"} · ${row.matches.toLocaleString("en-US")} T20s`}
                    >
                      {row.team ?? "—"} · {row.matches.toLocaleString("en-US")} T20s
                    </span>
                  </span>
                </button>
              ))}
              {options.length > 30 ? (
                <p className={`caption-4 faint ${styles.listMsg}`}>
                  Showing the first 30 of the top 250. Type to narrow the list.
                </p>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
