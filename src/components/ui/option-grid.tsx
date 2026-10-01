"use client";

import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

export interface OptionGridItem<T extends string> {
  value: T;
  label: ReactNode;
  /** Small second line, e.g. "default". */
  hint?: ReactNode;
  disabled?: boolean;
}

/**
 * A row of equal-width option cards - one selected, drawn with an accent
 * border and tint. The Frequency picker (Daily / Weekly / Monthly) and the
 * deadline extension picker (+48h / +5d / +7d / Pick date) both use it.
 * Semantically a radio group, so arrow keys aren't wired but Tab + Space work.
 */
export function OptionGrid<T extends string>({
  options,
  value,
  onValueChange,
  label,
  className,
}: {
  options: OptionGridItem<T>[];
  value: T;
  onValueChange: (value: T) => void;
  /** Accessible name for the group. */
  label: string;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("grid gap-2", className)}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={option.disabled}
            onClick={() => onValueChange(option.value)}
            className={cn(
              "flex min-h-[46px] flex-col items-center justify-center rounded-btn-desktop px-2 py-2 text-center transition-colors",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
              "disabled:cursor-not-allowed disabled:opacity-50",
              active
                ? "border-2 border-accent bg-accent/5 text-accent"
                : "border border-border bg-surface text-ink hover:bg-table-head",
            )}
          >
            <span className="font-semibold text-body-lg">{option.label}</span>
            {option.hint ? (
              <span className={cn("text-caption", active ? "text-accent" : "text-secondary-text")}>
                {option.hint}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
