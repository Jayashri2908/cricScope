"use client";

export type SegmentedOption = { value: string; label: string };

export type SegmentedControlProps = {
  value: string;
  onChange: (value: string) => void;
  options: SegmentedOption[];
  ariaLabel?: string;
};

/** Pill-group switcher (format filters, chart modes). */
export function SegmentedControl({ value, onChange, options, ariaLabel }: SegmentedControlProps) {
  return (
    <div className="seg" role="group" aria-label={ariaLabel}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            className={`seg-btn ${active ? "seg-btn-active" : ""}`.trim()}
            aria-pressed={active}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
