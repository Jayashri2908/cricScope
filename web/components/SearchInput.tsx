"use client";

import { MagnifyingGlass, X } from "@phosphor-icons/react/dist/ssr";
import type { ComponentProps } from "react";

export type SearchInputProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  large?: boolean;
  autoFocus?: boolean;
  id?: string;
} & Omit<ComponentProps<"input">, "value" | "onChange" | "size">;

/** Text input with a search glyph and inline clear button. */
export function SearchInput({
  value,
  onChange,
  placeholder = "Search players…",
  ariaLabel = "Search",
  large = false,
  autoFocus = false,
  id,
  className = "",
  ...rest
}: SearchInputProps) {
  return (
    <div className="row-8" style={{ position: "relative" }}>
      <MagnifyingGlass
        size={large ? 20 : 16}
        weight="bold"
        aria-hidden
        style={{
          position: "absolute",
          left: large ? 16 : 12,
          top: "50%",
          transform: "translateY(-50%)",
          color: "var(--text-3)",
          pointerEvents: "none",
        }}
      />
      <input
        id={id}
        type="search"
        role="searchbox"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        autoFocus={autoFocus}
        className={`input ${large ? "input-lg" : ""} ${className}`.trim()}
        style={{ paddingLeft: large ? 44 : 36, paddingRight: value ? 36 : 12 }}
        {...rest}
      />
      {value ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange("")}
          style={{
            position: "absolute",
            right: 8,
            top: "50%",
            transform: "translateY(-50%)",
            color: "var(--text-3)",
            padding: 4,
            borderRadius: 6,
          }}
          className="btn-icon"
        >
          <X size={14} weight="bold" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}
