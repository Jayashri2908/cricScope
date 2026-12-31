"use client";

import { useData, useDebouncedValue } from "@/components/hooks";
import { searchPlayers } from "@/lib/data";
import type { PlayerSummary } from "@/lib/types";
import { MagnifyingGlass } from "@phosphor-icons/react/dist/ssr";
import { useCallback, useEffect, useRef, useState } from "react";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { Skeleton } from "@/components/States";
import { Select } from "@/components/Select";
import styles from "./player.module.css";

export type PlayerPickerProps = {
  /** Currently open player id (always offered, even outside the top 250). */
  playerId: string;
  playerName: string;
  topPlayers: PlayerSummary[];
  topLoading: boolean;
  onSelect: (id: string, name?: string) => void;
  /** Inline toolbar variant: compact select + search with sr-only labels. */
  compact?: boolean;
};

/**
 * Player control: native select over the top 250 (ordered by matches) plus a
 * debounced Cricsheet-wide search dropdown, so any player can be opened.
 */
export function PlayerPicker({
  playerId,
  playerName,
  topPlayers,
  topLoading,
  onSelect,
  compact = false,
}: PlayerPickerProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const debounced = useDebouncedValue(query, 250);
  const trimmed = debounced.trim();
  const loadSearch = useCallback(() => searchPlayers(trimmed), [trimmed]);
  const { data: results, loading: searchLoading, error: searchError } = useData(loadSearch, [trimmed]);

  useEffect(() => {
    setActiveIndex(0);
  }, [results]);

  function commit(id: string, name?: string) {
    onSelect(id, name);
    setQuery("");
    setOpen(false);
  }

  function handleSelect(id: string) {
    const label = selectOptions.find((option) => option.value === id)?.label;
    setQuery("");
    setOpen(false);
    onSelect(id, label);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      setOpen(false);
      return;
    }
    if (!open) {
      if (e.key === "ArrowDown") setOpen(true);
      return;
    }
    const list = results ?? [];
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (list.length === 0 ? 0 : (i + 1) % list.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => (list.length === 0 ? 0 : (i - 1 + list.length) % list.length));
    } else if (e.key === "Enter") {
      const row = list[activeIndex];
      if (row) {
        e.preventDefault();
        commit(row.id, row.name);
      }
    }
  }

  const inTop = topPlayers.some((p) => p.id === playerId);
  const selectOptions = inTop
    ? topPlayers.map((p) => ({ value: p.id, label: p.name }))
    : [{ value: playerId, label: playerName }, ...topPlayers.map((p) => ({ value: p.id, label: p.name }))];

  const searchPopup =
    open && trimmed.length > 0 ? (
      <div
        id="player-search-list"
        role="listbox"
        aria-label="Player search results"
        className={styles.searchPop}
      >
        {searchLoading ? (
          <div className={styles.searchMsg}>
            <Skeleton className="skeleton-text" style={{ width: "70%" }} />
          </div>
        ) : searchError ? (
          <p className={`caption-2 ${styles.searchMsg}`} role="alert">
            {searchError}
          </p>
        ) : !results || results.length === 0 ? (
          <p className={`caption-2 ${styles.searchMsg}`}>
            No players found for “{trimmed}”. Try a shorter search.
          </p>
        ) : (
          results.map((row, i) => (
            <button
              key={row.id}
              type="button"
              role="option"
              id={`player-opt-${row.id}`}
              aria-selected={i === activeIndex}
              className={`${styles.searchOption} ${i === activeIndex ? styles.searchOptionActive : ""}`.trim()}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActiveIndex(i)}
              onClick={() => commit(row.id, row.name)}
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
          ))
        )}
      </div>
    ) : null;

  const searchInput = (
    <div className="row-8" style={{ position: "relative" }}>
      <MagnifyingGlass
        size={16}
        weight="bold"
        aria-hidden
        style={{
          position: "absolute",
          left: 12,
          top: "50%",
          transform: "translateY(-50%)",
          color: "var(--text-3)",
          pointerEvents: "none",
        }}
      />
      <input
        id="player-search"
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls="player-search-list"
        aria-autocomplete="list"
        aria-activedescendant={open && results?.[activeIndex] ? `player-opt-${results[activeIndex].id}` : undefined}
        className={compact ? `input ${styles.compactInput}` : "input"}
        style={{ paddingLeft: 36 }}
        placeholder={compact ? "Search any player…" : "Name or unique name…"}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
    </div>
  );

  if (compact) {
    return (
      <div className={styles.pickerCompact}>
        <div className={styles.pickerCompactSelect}>
          <label htmlFor="player-select" className="sr-only">
            Top 250 by matches
          </label>
          <Select
            id="player-select"
            value={playerId}
            onChange={handleSelect}
            options={selectOptions}
          />
        </div>
        <div
          ref={containerRef}
          className={styles.searchBlockCompact}
          onBlur={(e) => {
            if (!containerRef.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
          }}
        >
          <label htmlFor="player-search" className="sr-only">
            Search any Cricsheet player
          </label>
          {searchInput}
          {searchPopup}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.controlBlock}>
      <label htmlFor="player-select" className="caption-3 muted">
        Top 250 by matches{topLoading ? " · loading…" : ""}
      </label>
      <Select
        id="player-select"
        value={playerId}
        onChange={handleSelect}
        options={selectOptions}
      />

      <div
        ref={containerRef}
        className={styles.searchBlock}
        onBlur={(e) => {
          if (!containerRef.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
        }}
      >
        <label htmlFor="player-search" className="caption-3 muted">
          Search any Cricsheet player
        </label>
        {searchInput}
        {searchPopup}
      </div>
    </div>
  );
}
