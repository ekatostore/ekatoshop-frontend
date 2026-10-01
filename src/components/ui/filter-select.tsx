"use client";

import { Select, type SelectProps } from "./select";

export interface FilterSelectOption {
  value: string;
  label: string;
}

/**
 * The console's compact filter dropdown - reads "Campaign: All ▾". Built on
 * the shared <Select> (variant="filter"), so it opens the same themed,
 * keyboard-accessible list as every other dropdown in the app.
 */
export function FilterSelect({
  label,
  options,
  value,
  bare = false,
  className,
  ...props
}: Omit<SelectProps, "value" | "children" | "variant" | "filterLabel"> & {
  /** Visible prefix and accessible name, e.g. "Campaign". */
  label: string;
  /** Show only the selected value, bolder - the "Sep 2026 ▾" period button. */
  bare?: boolean;
  options: FilterSelectOption[];
  value: string;
}) {
  return (
    <Select {...props} variant="filter" filterLabel={label} aria-label={props["aria-label"] ?? label} bare={bare} value={value} className={className}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </Select>
  );
}
