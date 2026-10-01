import "server-only";

import { parseISO } from "date-fns";

import { policyDay } from "@/lib/format/working-days";

import { listCampaigns } from "./queries";
import type { CampaignAdmin } from "./types";

export interface FailedCandidate {
  campaign: CampaignAdmin;
  /** Working day since close, 1-based ("Day 4 of 5"). */
  day: number;
}

/**
 * The failed-campaign queue: campaigns whose deadline passed short of MOQ and
 * that still hold buyers' money. Confirming calls fail-and-refund, which
 * queues one refund per held order.
 *
 * Assembled from GET campaigns/?status__in=live,closing,failed&ordering=deadline
 * (up to 4 pages) until the API offers a queue filter (see the gap list - 
 * including whether the closing job moves such campaigns to `failed` without
 * queueing refunds, which fail-and-refund then refuses).
 */
export async function listFailedCandidates(now: Date = new Date()): Promise<FailedCandidate[]> {
  const rows: CampaignAdmin[] = [];
  for (let page = 1; page <= 4; page += 1) {
    const data = await listCampaigns({ status__in: ["live", "closing", "failed"], ordering: "deadline", page });
    rows.push(...data.results);
    if (!data.next) break;
  }
  return rows
    .filter((c) => {
      const closed = parseISO(c.deadline).getTime() <= now.getTime();
      const short = c.committed_units < c.moq_target;
      const holding = Number(c.held_ghs) > 0;
      return closed && short && holding;
    })
    .map((campaign) => ({ campaign, day: policyDay(parseISO(campaign.deadline), now) }))
    .sort((a, b) => b.day - a.day);
}
