"use client";

export type SelectOption = { value: string; label: string };

export type SelectProps = {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  label?: string;
  id?: string;
  className?: string;
};

/** Styled native select (keyboard + mobile friendly by default). */
export function Select({ value, onChange, options, label, id, className = "" }: SelectProps) {
  const select = (
    <select
      id={id}
      className={`select ${className}`.trim()}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
  if (!label) return select;
  return (
    <div className="stack-4">
      <label htmlFor={id} className="caption-3 muted">
        {label}
      </label>
      {select}
    </div>
  );
}
