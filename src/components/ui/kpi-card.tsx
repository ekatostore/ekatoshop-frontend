import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

export type KpiTone = "ink" | "good" | "warn" | "bad" | "info" | "held";

const VALUE: Record<KpiTone, string> = {
  ink: "text-ink",
  good: "text-signal-good",
  warn: "text-signal-warn",
  bad: "text-signal-bad",
  info: "text-signal-info",
  held: "text-signal-urgent",
};

/**
 * Headline figure card - "Refund liability ₵ 74,300 · 21 buyers". `tone`
 * colours the figure; `emphasis` also tints the border and label, which the
 * designs use for figures that need action (failed refunds, missing lines).
 */
export function KpiCard({
  label,
  value,
  sub,
  tone = "ink",
  subTone,
  emphasis,
  size = "lg",
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  sub?: ReactNode;
  tone?: KpiTone;
  subTone?: KpiTone | "muted";
  /** Tints the border (and label) - `bad` = red, `warn` = amber. */
  emphasis?: "bad" | "warn";
  size?: "md" | "lg";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-1 rounded-card border border-border-card bg-surface px-4 py-3.5",
        emphasis === "bad"
          ? "border-callout-error-border"
          : emphasis === "warn"
            ? "border-callout-warn-border"
            : "border-border-card",
        className,
      )}
    >
      <span
        className={cn(
          "truncate text-body",
          emphasis === "bad" ? "text-signal-bad" : emphasis === "warn" ? "text-callout-warn-fg" : "text-secondary-text",
        )}
      >
        {label}
      </span>
      <span
        className={cn(
          "truncate font-bold font-mono tabular-nums",
          size === "lg" ? "text-[22px] leading-8 sm:text-[26px]" : "text-display",
          VALUE[tone],
        )}
      >
        {value}
      </span>
      {sub ? (
        <span
          className={cn(
            "truncate font-mono text-caption",
            subTone && subTone !== "muted" ? VALUE[subTone] : "text-secondary-text",
          )}
        >
          {sub}
        </span>
      ) : null}
    </div>
  );
}

/** Four-up on desktop, two-up on a phone. */
export function KpiGrid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4", className)}>{children}</div>;
}
