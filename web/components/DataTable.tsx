"use client";

import { useMemo, useState } from "react";
import { CaretDown, CaretUp } from "@phosphor-icons/react/dist/ssr";
import { EmptyState } from "./States";

export type Column<T> = {
  key: string;
  header: string;
  align?: "left" | "right" | "center";
  width?: string;
  /** Cell content; defaults to the raw value via `value`. */
  render?: (row: T) => React.ReactNode;
  /** Enable sorting on this column (number or string). */
  sortValue?: (row: T) => number | string;
  ariaSortLabel?: string;
};

export type DataTableProps<T> = {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T, index: number) => string;
  initialSort?: { key: string; dir: "asc" | "desc" };
  compact?: boolean;
  /** Cap the body height with a sticky header (px). */
  maxHeight?: number;
  emptyTitle?: string;
  emptyMessage?: string;
  ariaLabel?: string;
};

/**
 * Dark data table: sticky header, zebra rows, hover, right-aligned numeric
 * columns (add className "td-num" via render), optional column sorting.
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  initialSort,
  compact = false,
  maxHeight,
  emptyTitle = "Nothing to show",
  emptyMessage = "No rows matched the current filters.",
  ariaLabel = "Data table",
}: DataTableProps<T>) {
  const [sort, setSort] = useState(initialSort ?? null);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.sortValue) return rows;
    const vals = rows.map((row) => ({ row, v: col.sortValue!(row) }));
    vals.sort((a, b) => {
      const av = a.v;
      const bv = b.v;
      let cmp: number;
      if (typeof av === "number" && typeof bv === "number") cmp = av - bv;
      else cmp = String(av).localeCompare(String(bv));
      return sort.dir === "asc" ? cmp : -cmp;
    });
    return vals.map((x) => x.row);
  }, [rows, sort, columns]);

  if (rows.length === 0) {
    return <EmptyState title={emptyTitle} message={emptyMessage} />;
  }

  const scrollStyle = maxHeight ? { maxHeight } : undefined;

  return (
    <div
      className={`table-scroll ${compact ? "compact" : ""} ${maxHeight ? "table-scroll-sticky" : ""}`.trim()}
      style={scrollStyle}
    >
      <table className="data-table" aria-label={ariaLabel}>
        <thead>
          <tr>
            {columns.map((col) => {
              const active = sort?.key === col.key;
              return (
                <th
                  key={col.key}
                  style={{
                    width: col.width,
                    textAlign: col.align === "right" ? "right" : col.align === "center" ? "center" : "left",
                  }}
                  aria-sort={active ? (sort!.dir === "asc" ? "ascending" : "descending") : col.sortValue ? "none" : undefined}
                >
                  {col.sortValue ? (
                    <button
                      type="button"
                      className="th-sort"
                      style={{ justifyContent: col.align === "right" ? "flex-end" : "flex-start", width: "100%" }}
                      onClick={() =>
                        setSort((s) =>
                          s?.key === col.key
                            ? { key: col.key, dir: s.dir === "asc" ? "desc" : "asc" }
                            : { key: col.key, dir: "desc" },
                        )
                      }
                      aria-label={`Sort by ${col.ariaSortLabel ?? col.header}`}
                    >
                      {col.header}
                      {active ? (
                        sort!.dir === "asc" ? (
                          <CaretUp size={12} weight="bold" aria-hidden />
                        ) : (
                          <CaretDown size={12} weight="bold" aria-hidden />
                        )
                      ) : (
                        <CaretDown size={12} weight="bold" aria-hidden style={{ opacity: 0.35 }} />
                      )}
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row, i) => (
            <tr key={rowKey(row, i)}>
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={col.align === "right" ? "td-num" : col.align === "center" ? "td-center" : undefined}
                  style={col.align === "left" ? { textAlign: "left" } : undefined}
                >
                  {col.render ? col.render(row) : String((row as Record<string, unknown>)[col.key] ?? "—")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
