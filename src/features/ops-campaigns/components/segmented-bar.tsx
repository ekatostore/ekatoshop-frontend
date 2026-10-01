import type { CSSProperties } from "react";

import { cn } from "@/lib/cn";

import type { ProgressTone } from "../metrics";

const FILL: Record<ProgressTone, string> = {
  good: "text-signal-good",
  warn: "text-signal-warn",
  bad: "text-signal-bad",
};

/**
 * The design's "tick" progress bar: evenly spaced vertical ticks, filled ticks
 * in the tone colour over a pale track. `size="lg"` is the tall detail-page bar.
 * Overshoot (143 / 100) simply renders full.
 */
export function SegmentedBar({
  value,
  max,
  tone,
  size = "sm",
  className,
  label,
}: {
  value: number;
  max: number;
  tone: ProgressTone;
  size?: "sm" | "lg";
  className?: string;
  /** Accessible name, e.g. "80 of 100 units committed". */
  label?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  const style = (
    size === "lg" ? { "--tick": "4px", "--tick-gap": "2px" } : { "--tick": "2px", "--tick-gap": "1.5px" }
  ) as CSSProperties;

  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-label={label}
      style={style}
      className={cn("relative w-full overflow-hidden", size === "lg" ? "h-[26px]" : "h-[7px]", className)}
    >
      <div className="absolute inset-0 bg-ticks text-hatch-a" />
      <div className={cn("absolute inset-y-0 left-0 bg-ticks", FILL[tone])} style={{ width: `${pct}%` }} />
    </div>
  );
}
