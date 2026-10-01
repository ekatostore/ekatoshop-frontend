"use client";

import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

export interface RadioCardOption<T extends string> {
  value: T;
  title: ReactNode;
  hint?: ReactNode;
  disabled?: boolean;
}

/**
 * Stacked choice cards with a radio mark - the "Resolve" options on a failed
 * refund. The selected card gets the accent border and tint.
 */
export function RadioCards<T extends string>({
  options,
  value,
  onValueChange,
  label,
}: {
  options: RadioCardOption<T>[];
  value: T;
  onValueChange: (value: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-col gap-2">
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
              "flex items-start gap-3 rounded-btn-desktop px-4 py-3 text-left transition-colors",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
              "disabled:cursor-not-allowed disabled:opacity-50",
              active ? "border-2 border-accent bg-accent/5" : "border border-border bg-surface hover:bg-table-head",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2",
                active ? "border-accent" : "border-border",
              )}
            >
              {active ? <span className="size-2.5 rounded-full bg-accent" /> : null}
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="font-semibold text-body-lg text-ink">{option.title}</span>
              {option.hint ? <span className="text-caption text-secondary-text">{option.hint}</span> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
