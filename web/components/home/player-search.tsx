"use client";

import Link from "next/link";
import { useState } from "react";
import { MagnifyingGlass } from "@phosphor-icons/react/dist/ssr";
import { searchPlayers } from "@/lib/data";
import type { PlayerSummary } from "@/lib/types";
import { fmtInt } from "@/lib/format";
import { Panel } from "../Panel";
import { SearchInput } from "../SearchInput";
import { PlayerAvatar } from "../PlayerAvatar";
import { EmptyState, ErrorState, Skeleton } from "../States";
import { useData, useDebouncedValue } from "../hooks";

const MAX_ROWS = 8;

/** Player search — debounced name search with skeleton, empty and error states. */
export function PlayerSearch() {
  const [query, setQuery] = useState("");
  const debounced = useDebouncedValue(query, 250);
  const trimmed = debounced.trim();
  const active = trimmed.length > 0;

  const { data, loading, error, reload } = useData(
    () => (active ? searchPlayers(trimmed) : Promise.resolve<PlayerSummary[]>([])),
    [active, trimmed],
  );

  const rows = active ? (data ?? []).slice(0, MAX_ROWS) : [];

  return (
    <section className="section" aria-label="Player search">
      <Panel
        title="Find a player"
        hint="Search by name across every Cricsheet identity in the database"
      >
        <div className="stack-16">
          <SearchInput
            id="player-search"
            value={query}
            onChange={setQuery}
            placeholder="Search a player name, e.g. Smriti Mandhana"
            ariaLabel="Search players by name"
            large
          />

          {!active ? (
            <div className="row-8" style={{ alignItems: "center" }}>
              <MagnifyingGlass
                size={16}
                weight="duotone"
                aria-hidden
                style={{ color: "var(--text-3)", flexShrink: 0 }}
              />
              <span className="caption-2 muted">
                Type a few letters to search every player in the database. Try a surname — Kohli,
                Mandhana, Rashid.
              </span>
            </div>
          ) : loading ? (
            <div className="stack-8" aria-busy="true" role="status">
              {[0, 1, 2, 3].map((i) => (
                <div className="search-row" key={i} aria-hidden="true">
                  <Skeleton style={{ width: 32, height: 32, borderRadius: 999 }} />
                  <div className="stack-4">
                    <Skeleton className="skeleton-text" style={{ width: "38%" }} />
                    <Skeleton className="skeleton-text" style={{ width: "24%" }} />
                  </div>
                  <Skeleton className="skeleton-text" style={{ width: 120 }} />
                </div>
              ))}
            </div>
          ) : error ? (
            <ErrorState title="Search failed" message={error} onRetry={reload} />
          ) : rows.length === 0 ? (
            <EmptyState
              title="No players matched"
              message={`"${trimmed}" does not match any player name in the database. Check the spelling or try a shorter fragment.`}
              icon={<MagnifyingGlass size={20} weight="duotone" aria-hidden />}
            />
          ) : (
            <>
              <ul className="stack-4">
                {rows.map((player) => (
                  <li key={player.id}>
                    <Link href={`/player?player=${player.id}`} className="search-row">
                      <PlayerAvatar name={player.name} size="sm" />
                      <span className="stack-4">
                        <span className="body-3">{player.name}</span>
                        <span className="caption-3 faint">
                          {[player.country, player.team, player.role].filter(Boolean).join(" · ") ||
                            "Cricsheet identity"}
                        </span>
                      </span>
                      <span
                        className="row-8 search-row-stats"
                        style={{ alignItems: "baseline", justifyContent: "flex-end" }}
                      >
                        <span className="num caption-2 muted">{fmtInt(player.matches)} mat</span>
                        <span className="num caption-2 muted">{fmtInt(player.runs)} runs</span>
                        <span className="num caption-2 muted">{fmtInt(player.wickets)} wkts</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              {(data?.length ?? 0) > MAX_ROWS ? (
                <span className="caption-3 faint">
                  Showing the first {MAX_ROWS} matches. Refine the search to narrow it down.
                </span>
              ) : null}
            </>
          )}
        </div>
      </Panel>
    </section>
  );
}
