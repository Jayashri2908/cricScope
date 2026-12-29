"use client";

import { MagnifyingGlass, Warning } from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Panel } from "@/components/Panel";
import { SearchInput } from "@/components/SearchInput";
import { LiveScores } from "@/components/live/LiveScores";
import { Select, type SelectOption } from "@/components/Select";
import { EmptyState, ErrorState, SkeletonLines } from "@/components/States";
import { useData, useDebouncedValue } from "@/components/hooks";
import { FORMATS, LEAGUE_FILTER } from "@/lib/constants";
import { getMatch, listMatches } from "@/lib/data";
import type { MatchListRow } from "@/lib/types";
import { MatchDetail, MatchDetailSkeleton } from "./MatchDetail";
import { matchLabel } from "./helpers";
import styles from "./scorecard.module.css";

const PAGE_SIZE = 60;

const leagueOptions: SelectOption[] = FORMATS.map((name) => ({ value: name, label: name }));

export function ScorecardView() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const [league, setLeague] = useState<string>(FORMATS[0]);
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 250);
  const leagueId = LEAGUE_FILTER[league] ?? null;

  const requested = searchParams.get("match")?.trim() || null;

  const loadRows = useCallback(
    () => listMatches(leagueId, debouncedQuery, PAGE_SIZE),
    [leagueId, debouncedQuery],
  );
  const rows = useData(loadRows, [leagueId, debouncedQuery]);

  const rowsData = useMemo(() => rows.data ?? [], [rows.data]);
  const requestedInList = !!requested && rowsData.some((row) => row.match_id === requested);

  // Deep links (e.g. from Tournament): fetch the requested match even when the
  // current filter list does not include it, and pin it to the top of the picker.
  const loadLinked = useCallback(
    () => (requested && !requestedInList ? getMatch(requested) : Promise.resolve(null)),
    [requested, requestedInList],
  );
  const linked = useData(loadLinked, [requested, requestedInList]);

  const pickerRows = useMemo<MatchListRow[]>(() => {
    const linkedRow = linked.data;
    if (requested && !requestedInList && linkedRow) {
      return [linkedRow, ...rowsData.filter((row) => row.match_id !== linkedRow.match_id)];
    }
    return rowsData;
  }, [requested, requestedInList, linked.data, rowsData]);

  const requestedActive =
    !!requested &&
    (pickerRows.some((row) => row.match_id === requested) ||
      linked.loading ||
      !!linked.data);
  const selectedId = requested && requestedActive ? requested : pickerRows[0]?.match_id ?? "";

  const loadDetail = useCallback(
    () => (selectedId ? getMatch(selectedId) : Promise.resolve(null)),
    [selectedId],
  );
  const detail = useData(loadDetail, [selectedId]);

  const setMatchParam = (id: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (id) params.set("match", id);
    else params.delete("match");
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const matchOptions: SelectOption[] = pickerRows.map((row) => ({
    value: row.match_id,
    label: matchLabel(row),
  }));

  return (
    <div className="section">
      <div className="container stack-24">
        <header className="hero-copy">
          <p className="eyebrow">Match centre · ball by ball</p>
          <div className="stack-8">
            <h1 className="heading-1">
              Read the <span className="grad-text">whole match.</span>
            </h1>
            <p className="body-3 muted" style={{ maxWidth: 680 }}>
              Every innings, dismissal, spell, fall of wicket and partnership from the Cricsheet
              ball by ball record. Search by team, competition or venue.
            </p>
          </div>
        </header>

        <LiveScores />

        <Panel title="Find a match" hint="Filter by competition, then search by team, venue or competition name">
          <div className="stack-16">
            <div className={styles.filters}>
              <Select
                label="Competition"
                id="scorecard-league"
                value={league}
                onChange={setLeague}
                options={leagueOptions}
              />
              <SearchInput
                ariaLabel="Search matches"
                id="scorecard-search"
                value={query}
                onChange={setQuery}
                placeholder="Team, competition or venue"
              />
            </div>

            {rows.error ? (
              <ErrorState
                title="Matches could not be loaded"
                message={rows.error}
                onRetry={rows.reload}
              />
            ) : rows.loading && !rows.data ? (
              <SkeletonLines n={5} />
            ) : pickerRows.length === 0 ? (
              <EmptyState
                title="No matches found"
                message="No matches match that filter. Try another competition or clear the search."
                icon={<MagnifyingGlass size={28} />}
              />
            ) : (
              <Select
                label="Match"
                id="scorecard-match"
                value={selectedId}
                onChange={setMatchParam}
                options={matchOptions}
              />
            )}
          </div>
        </Panel>

        {detail.error ? (
          <ErrorState
            title="That match could not be loaded"
            message={detail.error}
            onRetry={detail.reload}
          />
        ) : detail.loading && !detail.data ? (
          <MatchDetailSkeleton />
        ) : detail.data ? (
          <MatchDetail match={detail.data} />
        ) : selectedId ? (
          <div className="note" role="alert">
            <Warning className="note-icon" size={20} weight="duotone" />
            <span>That match could not be loaded. It may be outside the current data checkout.</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
