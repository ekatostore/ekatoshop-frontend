"use client";

import { cn } from "@/lib/cn";

export interface TabItem {
  value: string;
  label: string;
  count?: number;
}

/**
 * Controlled tab strip. Underline style, horizontally scrollable on a phone.
 * List screens drive `value` from the URL (nuqs) so a tab is shareable.
 */
export function Tabs({
  tabs,
  value,
  onValueChange,
  className,
}: {
  tabs: TabItem[];
  value: string;
  onValueChange: (value: string) => void;
  className?: string;
}) {
  return (
    <div className={cn("hide-scrollbar flex gap-1 overflow-x-auto overflow-y-hidden border-border-hairline border-b", className)} role="tablist">
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onValueChange(tab.value)}
            className={cn(
              "-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 font-medium text-body transition-colors",
              active
                ? "border-accent text-ink"
                : "border-transparent text-secondary-text hover:text-ink",
            )}
          >
            {tab.label}
            {typeof tab.count === "number" ? (
              <span className="ml-1.5 text-caption text-muted tabular-nums">{tab.count}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
