import { differenceInSeconds, format, parseISO } from "date-fns";

import type { AdminTier, CampaignAdmin, CampaignStatus } from "./types";

/**
 * Pure, isomorphic helpers that turn a CampaignAdmin into what the dashboard
 * and detail screens show. No I/O - safe on server and client.
 */

export interface TierBand {
  tier: AdminTier;
  /** 1-based display index ("T2"). */
  index: number;
  from: number;
  /** Inclusive upper bound; `null` = open-ended. */
  to: number | null;
}

/** Tiers ordered by sequence, with unit bands filled in where the API left them open. */
export function tierBands(tiers: AdminTier[]): TierBand[] {
  const sorted = [...tiers].filter((t) => t.is_active !== false).sort((a, b) => a.sequence - b.sequence);
  let nextFrom = 1;
  return sorted.map((tier, i) => {
    const from = tier.min_quantity ?? nextFrom;
    const following = sorted[i + 1];
    const to = tier.max_quantity ?? (following?.min_quantity != null ? following.min_quantity - 1 : null);
    nextFrom = (to ?? from) + 1;
    return { tier, index: i + 1, from, to };
  });
}

/** The band the *next* buyer pays - the tier currently on sale. */
export function currentBand(campaign: Pick<CampaignAdmin, "tiers" | "committed_units">): TierBand | null {
  const bands = tierBands(campaign.tiers);
  if (bands.length === 0) return null;
  const unit = Math.max(1, campaign.committed_units);
  return bands.find((b) => unit >= b.from && (b.to === null || unit <= b.to)) ?? bands[bands.length - 1] ?? null;
}

/**
 * The tier on sale now, from the server's `current_tier`, with its 1-based
 * display index ("T2") among the campaign's active tiers. Falls back to the
 * tier's sequence if it isn't in the list (e.g. deactivated since).
 */
export function currentTierDisplay(
  campaign: Pick<CampaignAdmin, "tiers" | "current_tier">,
): { index: number; unitPrice: string; id: string } | null {
  const current = campaign.current_tier;
  if (!current?.id) return null;
  const band = tierBands(campaign.tiers).find((b) => b.tier.id === current.id);
  return { id: current.id, index: band?.index ?? current.sequence, unitPrice: current.unit_price_ghs };
}

export type ProgressTone = "good" | "warn" | "bad";

/** Green from 80 % (or once met), amber below, red when the campaign failed. */
export function progressTone(campaign: Pick<CampaignAdmin, "status" | "progress">): ProgressTone {
  if (campaign.status === "failed" || campaign.status === "cancelled") return "bad";
  return campaign.progress >= 0.8 ? "good" : "warn";
}

export const LIVE_STATUSES: CampaignStatus[] = ["live", "closing"];
export const isLiveish = (status: CampaignStatus) => LIVE_STATUSES.includes(status);

export interface ClosesLabel {
  label: string;
  tone: "urgent" | "normal" | "closed";
}

/** `"14h 19m"` (< 24h, amber), `"2d 04h"`, or `"closed 8 Sep"`. */
export function closesLabel(deadline: string, now: Date, ended: boolean): ClosesLabel {
  const date = parseISO(deadline);
  const seconds = differenceInSeconds(date, now);
  if (ended || Number.isNaN(seconds) || seconds <= 0) {
    return { label: Number.isNaN(date.getTime()) ? "closed" : `closed ${format(date, "d MMM")}`, tone: "closed" };
  }
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days >= 1) return { label: `${days}d ${String(hours).padStart(2, "0")}h`, tone: "normal" };
  return { label: `${hours}h ${String(minutes).padStart(2, "0")}m`, tone: "urgent" };
}

/** `CMP-2041` → `2041`; keeps codes that are already numeric. */
export function shortCode(code: string): string {
  const match = /(\d+)\s*$/.exec(code);
  return match?.[1] ?? code;
}
