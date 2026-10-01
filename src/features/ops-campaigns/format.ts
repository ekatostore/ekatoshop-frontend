import type { CampaignStatus } from "./types";

interface Meta {
  label: string;
  tone: "good" | "warn" | "bad" | "neutral";
}

export function campaignStatusMeta(status: CampaignStatus): Meta {
  switch (status) {
    case "draft":
      return { label: "Draft", tone: "neutral" };
    // Design: a live campaign is still "in progress" (amber); green is reserved for MOQ met.
    case "live":
      return { label: "Live", tone: "warn" };
    case "closing":
      return { label: "Closing soon", tone: "warn" };
    case "target_met":
      return { label: "MOQ met", tone: "good" };
    case "failed":
      return { label: "Failed", tone: "bad" };
    case "cancelled":
      return { label: "Cancelled", tone: "neutral" };
    default:
      return { label: status, tone: "neutral" };
  }
}

export const CAMPAIGN_STATUS_FILTERS: { value: string; label: string }[] = [
  { value: "", label: "All" },
  { value: "draft", label: "Draft" },
  { value: "live", label: "Live" },
  { value: "closing", label: "Closing" },
  { value: "target_met", label: "MOQ met" },
  { value: "failed", label: "Failed" },
  { value: "cancelled", label: "Cancelled" },
];

/** A draft can be published only once these are in place (backend enforces too,
 *  returning 400 otherwise - this just keeps the button honest). */
export function publishBlockers(campaign: {
  status: CampaignStatus;
  tiers: unknown[];
  landed_cost_cny: string | null;
  deadline: string;
}): string[] {
  const blockers: string[] = [];
  if (campaign.status !== "draft") blockers.push("Only a draft can be published.");
  if (campaign.tiers.length === 0) blockers.push("Add at least one price tier.");
  if (!campaign.landed_cost_cny) blockers.push("Set the landed cost (CNY).");
  if (new Date(campaign.deadline).getTime() <= Date.now()) blockers.push("Set a future deadline.");
  return blockers;
}
