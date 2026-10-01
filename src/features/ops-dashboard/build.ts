import { campaignStatusMeta } from "@/features/ops-campaigns/format";
import { closesLabel, currentTierDisplay, progressTone, shortCode } from "@/features/ops-campaigns/metrics";
import type { CampaignAdmin, CampaignFacets, CampaignListQuery } from "@/features/ops-campaigns/types";
import { formatWhole } from "@/lib/format/money";

import type { BoardRow, BoardTab } from "./types";

/**
 * URL `?tab=` → board tab, the API status(es) it lists and its sort. Every tab
 * is one paged `GET campaigns/?status__in=…` call; Live sorts by soonest close.
 */
export const BOARD_TABS: {
  value: BoardTab;
  label: string;
  statuses: CampaignAdmin["status"][] | null;
  ordering?: CampaignListQuery["ordering"];
}[] = [
  { value: "all", label: "All", statuses: null },
  { value: "live", label: "Live", statuses: ["live", "closing"], ordering: "deadline" },
  { value: "moq", label: "MOQ reached", statuses: ["target_met"] },
  { value: "failed", label: "Failed", statuses: ["failed"] },
  { value: "closed", label: "Closed", statuses: ["cancelled"] },
];

export function parseBoardTab(raw: string | undefined): BoardTab {
  return BOARD_TABS.some((t) => t.value === raw) ? (raw as BoardTab) : "all";
}

/** The list query for one tab, page and category. */
export function boardQuery(tab: BoardTab, page: number, category?: string): CampaignListQuery {
  const def = BOARD_TABS.find((t) => t.value === tab) ?? BOARD_TABS[0]!;
  return {
    page,
    ...(def.statuses ? { status__in: def.statuses } : {}),
    ...(def.ordering ? { ordering: def.ordering } : {}),
    ...(category ? { category } : {}),
  };
}

/** Tab counts straight from the facets endpoint (one call, whole dataset). */
export function tabCounts(facets: CampaignFacets): Record<BoardTab, number> {
  const s = facets.status ?? {};
  const n = (key: string) => s[key] ?? 0;
  return {
    all: Object.values(s).reduce((sum, v) => sum + v, 0),
    live: n("live") + n("closing"),
    moq: n("target_met"),
    failed: n("failed"),
    closed: n("cancelled"),
  };
}

export function toBoardRow(c: CampaignAdmin, now: Date): BoardRow {
  const meta = campaignStatusMeta(c.status);
  const tier = currentTierDisplay(c);
  return {
    id: c.id,
    code: shortCode(c.code),
    title: c.title,
    committed: c.committed_units,
    moq: c.moq_target,
    progressTone: progressTone(c),
    tierLabel: tier ? `T${tier.index}` : "-",
    tierPrice: tier ? formatWhole(tier.unitPrice) : "",
    held: formatWhole(c.held_ghs),
    closes: closesLabel(c.deadline, now, c.status === "failed" || c.status === "cancelled"),
    deadline: c.deadline,
    statusLabel: meta.label,
    statusTone: meta.tone,
  };
}

/** The server export URL for what the board is showing (every page, not just this one). */
export function exportHref(tab: BoardTab, category?: string): string {
  const def = BOARD_TABS.find((t) => t.value === tab) ?? BOARD_TABS[0]!;
  const q = new URLSearchParams();
  if (def.statuses) q.set("status", def.statuses.join(","));
  if (category) q.set("category", category);
  const query = q.toString();
  return `/api/v1/platform/export/campaigns/${query ? `?${query}` : ""}`;
}
