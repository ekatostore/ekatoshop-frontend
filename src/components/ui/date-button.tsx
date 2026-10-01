"use client";

import { DatePicker } from "./date-picker";

/**
 * "14 Sep 2026 ▾" - the console's compact date chip. Built on <DatePicker>
 * (variant="filter"), so it opens the same themed calendar as every other
 * date field. Same props as before.
 */
export function DateButton({
  value,
  onChange,
  label,
  max,
  className,
}: {
  /** YYYY-MM-DD. */
  value: string;
  onChange: (value: string) => void;
  label: string;
  max?: string;
  className?: string;
}) {
  return (
    <DatePicker
      variant="filter"
      aria-label={label}
      required
      value={value}
      max={max}
      onValueChange={(v) => v && onChange(v)}
      className={className ? `font-semibold ${className}` : "font-semibold"}
    />
  );
}
