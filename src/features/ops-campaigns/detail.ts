import { addDays, differenceInCalendarDays, differenceInSeconds, format, parseISO, startOfDay } from "date-fns";

import { isLiveish } from "./metrics";
import type { CampaignAdmin, CampaignStats } from "./types";

/**
 * Turns GET campaigns/{id}/stats/ into what the campaign detail screen draws.
 * Every figure is the server's; this only shapes it (labels, bar kinds, the
 * chart window). Pure - the page fetches, this maps.
 */

export interface TierRow {
  key: string;
  label: string;
  price: string;
  units: number;
  state: "past" | "now" | "future";
}

export interface DayBar {
  date: string;
  units: number;
  kind: "past" | "recent" | "now" | "forecast";
}

export interface CampaignDetailStats {
  participants: number;
  /** Server decimal string, e.g. "1.95"; null before anyone commits. */
  avgUnits: string | null;
  heldGhs: string;
  /** Live campaigns only. */
  projectedAtClose: number | null;
  tiers: TierRow[];
  /** e.g. "19.4"; null without a landed cost or revenue. */
  blendedMarginPct: string | null;
  latest: { key: string; name: string; units: number; at: string }[];
  days: DayBar[];
  window: { startLabel: string; endLabel: string; todayIndex: number; endIsClose: boolean };
}

const present = (value: string | null | undefined): value is string => value != null && value.trim() !== "";

export function toDetailStats(campaign: CampaignAdmin, stats: CampaignStats, now: Date): CampaignDetailStats {
  const live = isLiveish(campaign.status);
  const today = startOfDay(now);
  const closeDay = startOfDay(parseISO(campaign.deadline));

  /* ── Tier split: server units per tier, positioned against the tier on sale ── */
  const currentSeq = campaign.current_tier?.id ? campaign.current_tier.sequence : null;
  const tiers: TierRow[] = [...stats.tiers]
    .sort((a, b) => a.sequence - b.sequence)
    .map((t, i) => ({
      key: t.tier_id,
      label: `Tier ${i + 1}`,
      price: t.unit_price_ghs,
      units: t.units,
      state: currentSeq === null ? "future" : t.sequence < currentSeq ? "past" : t.sequence === currentSeq ? "now" : "future",
    }));

  /* ── 14-day series: server history; days after today drawn as forecast ── */
  // The forecast bar is the server projection spread evenly over the days left.
  // Display only - the number shown under "Projected at close" is the server's.
  const secondsLeft = Math.max(0, differenceInSeconds(parseISO(campaign.deadline), now));
  const daysLeft = secondsLeft / 86_400;
  const remaining = Math.max(0, stats.projected_units_at_close - campaign.committed_units);
  const forecastPerDay = live && daysLeft > 0 ? Math.round((remaining / daysLeft) * 10) / 10 : 0;

  const series = [...stats.daily_commitments].sort((a, b) => a.date.localeCompare(b.date));
  const days: DayBar[] = series.map((d) => {
    const offset = differenceInCalendarDays(parseISO(d.date), today);
    if (offset > 0 && live) return { date: d.date, units: forecastPerDay, kind: "forecast" };
    // An ended campaign never forecasts; any day past today is just an empty bar.
    const kind: DayBar["kind"] = offset > 0 ? "past" : offset >= -1 ? "now" : offset >= -6 ? "recent" : "past";
    return { date: d.date, units: d.units, kind };
  });

  const first = series[0] ? parseISO(series[0].date) : addDays(today, -13);
  const last = series.at(-1) ? parseISO(series.at(-1)!.date) : today;

  return {
    participants: stats.participants,
    avgUnits: stats.participants > 0 && present(stats.avg_units_per_buyer) ? stats.avg_units_per_buyer : null,
    heldGhs: stats.held_ghs,
    projectedAtClose: live ? stats.projected_units_at_close : null,
    tiers,
    blendedMarginPct: present(stats.blended_margin_pct) ? stats.blended_margin_pct : null,
    latest: stats.latest.map((row, i) => ({
      key: `${row.created_at}-${i}`,
      name: row.customer_name || "Customer",
      units: row.units,
      at: row.created_at,
    })),
    days,
    window: {
      startLabel: format(first, "d MMM"),
      endLabel: format(last, "d MMM"),
      todayIndex: differenceInCalendarDays(today, first),
      endIsClose: differenceInCalendarDays(last, closeDay) === 0,
    },
  };
}

/** "2m ago" for the newest row, then "21m", "1h", "3d" - as designed. */
export function agoLabel(iso: string, now: Date, first: boolean): string {
  const s = Math.max(0, differenceInSeconds(now, parseISO(iso)));
  const text = s < 60 ? "now" : s < 3600 ? `${Math.floor(s / 60)}m` : s < 86_400 ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / 86_400)}d`;
  return first && text !== "now" ? `${text} ago` : text;
}
