import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

export interface Metric {
  label: string;
  value: ReactNode;
  tone?: "ink" | "good" | "warn" | "bad";
  /** Optional tooltip explaining how the number is derived. */
  hint?: string;
}

const TONE = {
  ink: "text-ink",
  good: "text-signal-good",
  warn: "text-signal-warn",
  bad: "text-signal-bad",
} as const;

/** Five headline cards across the top of the campaign dashboard. */
export function MetricStrip({ metrics }: { metrics: Metric[] }) {
  return (
    <section
      aria-label="Summary"
      className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5 [&>*:last-child:nth-child(odd)]:col-span-2 sm:[&>*:last-child:nth-child(odd)]:col-span-1"
    >
      {metrics.map((metric) => (
        <div
          key={metric.label}
          title={metric.hint}
          className="flex min-w-0 flex-col gap-1 rounded-card border border-border-card bg-surface px-3 pt-2.5 pb-3"
        >
          <span className="truncate text-caption text-secondary-text">{metric.label}</span>
          <span className={cn("font-semibold text-display tracking-[-0.01em] tabular-nums", TONE[metric.tone ?? "ink"])}>
            {metric.value}
          </span>
        </div>
      ))}
    </section>
  );
}

/** "₵ 862k" - the cedi sign set apart from the figure, as designed. */
export function Cedis({ children }: { children: ReactNode }) {
  return (
    <>
      <span className="mr-1.5 font-medium">₵</span>
      {children}
    </>
  );
}
