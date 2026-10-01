import "server-only";

import { isApiError } from "@/lib/api/errors";
import { serverApi, unwrap } from "@/lib/api/server";
import type { Paginated } from "@/features/shop/types";

import type {
  CampaignAdmin,
  CampaignFacets,
  CampaignListQuery,
  CampaignStats,
  CampaignSummary,
} from "./types";

/**
 * GET campaigns/. Each row carries server aggregates (held_ghs,
 * participants_count, current_tier). `status__in` goes out comma-separated
 * (`?status__in=live,closing`), the form django-filter's `__in` expects.
 */
export async function listCampaigns(
  query: CampaignListQuery = {},
): Promise<Paginated<CampaignAdmin>> {
  const api = await serverApi("staff");
  return (await unwrap(
    api.GET("/api/v1/campaigns/campaigns/", {
      params: { query },
      querySerializer: { array: { style: "form", explode: false } },
    }),
  )) as unknown as Paginated<CampaignAdmin>; // schema types current_tier loosely
}

export async function getCampaign(id: string): Promise<CampaignAdmin | null> {
  try {
    const api = await serverApi("staff");
    return (await unwrap(
      api.GET("/api/v1/campaigns/campaigns/{id}/", { params: { path: { id } } }),
    )) as unknown as CampaignAdmin; // schema types current_tier loosely
  } catch (error) {
    if (isApiError(error) && error.status === 404) return null;
    throw error;
  }
}

/** Whether any FX rate exists - publish needs one, so we warn on the detail
 *  page when the shelf is empty. */
export async function hasFxRate(): Promise<boolean> {
  try {
    const api = await serverApi("staff");
    const page = (await unwrap(
      api.GET("/api/v1/campaigns/fx-rates/", { params: { query: { page: 1 } } }),
    )) as { count: number };
    return page.count > 0;
  } catch {
    return true; // don't block the UI on a warning check
  }
}

export async function getCampaignFacets(): Promise<CampaignFacets> {
  const api = await serverApi("staff");
  return (await unwrap(api.GET("/api/v1/campaigns/campaigns/facets/"))) as CampaignFacets;
}

/** GET campaigns/summary/ - the dashboard's five headline cards in one call. */
export async function getCampaignSummary(): Promise<CampaignSummary> {
  const api = await serverApi("staff");
  return (await unwrap(api.GET("/api/v1/campaigns/campaigns/summary/"))) as CampaignSummary;
}

/**
 * GET campaigns/{id}/stats/ - the detail page monitor (participants, held,
 * projection, tier split, 14-day series, latest buyers). Gated on
 * campaigns:view, so it works for staff without orders access.
 */
export async function getCampaignStats(id: string): Promise<CampaignStats> {
  const api = await serverApi("staff");
  return (await unwrap(
    api.GET("/api/v1/campaigns/campaigns/{id}/stats/", { params: { path: { id } } }),
  )) as CampaignStats;
}
