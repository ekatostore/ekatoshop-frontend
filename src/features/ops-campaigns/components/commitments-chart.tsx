import { cn } from "@/lib/cn";

import type { CampaignDetailStats, DayBar } from "../detail";

const BAR: Record<DayBar["kind"], string> = {
  past: "bg-signal-chart-past",
  recent: "bg-signal-chart-recent",
  now: "bg-signal-chart-now",
  forecast: "bg-hatch-accent",
};

/**
 * 14-day "Commitments per day" column chart: older days pale, the last week
 * darker, yesterday + today in accent, remaining days to close as a hatched
 * forecast at the trailing 7-day rate. Plain divs - no chart lib needed.
 */
export function CommitmentsChart({ days, window }: Pick<CampaignDetailStats, "days" | "window">) {
  const max = Math.max(1, ...days.map((d) => d.units));
  const todayPct = ((window.todayIndex + 0.5) / days.length) * 100;
  const showToday = window.todayIndex >= 2 && window.todayIndex <= days.length - 1;
  const collide = showToday && window.todayIndex > days.length - 4;

  return (
    <figure className="flex flex-col gap-2">
      <div className="grid h-[118px] grid-cols-14 items-end gap-[3px] sm:gap-1.5">
        {days.map((day) => (
          <div
            key={day.date}
            title={`${day.date}: ${day.units} unit${day.units === 1 ? "" : "s"}${day.kind === "forecast" ? " (forecast)" : ""}`}
            className={cn("w-full rounded-[2px]", BAR[day.kind])}
            style={{ height: `${Math.max(day.units > 0 ? 6 : 2, (day.units / max) * 100)}%` }}
          />
        ))}
      </div>
      {/* When "today" sits within three bars of the end, the end label drops a line so they never overlap. */}
      <figcaption className={cn("relative font-mono text-[10.5px] leading-4 text-secondary-text", collide ? "h-8" : "h-4")}>
        <span className="absolute left-0">{window.startLabel}</span>
        {showToday ? (
          <span className="absolute -translate-x-1/2" style={{ left: `${todayPct}%` }}>
            today
          </span>
        ) : null}
        <span className={cn("absolute right-0", collide && "top-4")}>
          {window.endLabel}
          {window.endIsClose ? " close" : ""}
        </span>
      </figcaption>
    </figure>
  );
}
