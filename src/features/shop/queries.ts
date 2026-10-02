import "server-only";

import { env } from "@/env";
import { isApiError } from "@/lib/api/errors";
import { publicApi, serverApi, unwrap } from "@/lib/api/server";
import { hasSession } from "@/lib/auth/session";

import type { CampaignQuery, Paginated, SavedCampaign, ShopCampaign, ShopCategory } from "./types";

/** Public category chips - a flat array (unpaginated) of categories with at
 *  least one live campaign, each carrying its live-campaign count. */
export async function fetchCategories(): Promise<ShopCategory[]> {
  return (await unwrap(publicApi().GET("/api/v1/shop/categories/"))) as ShopCategory[];
}

/** Public campaign feed. No token - the endpoint is public and browsing works
 *  signed-out. Undefined filters are dropped by openapi-fetch. */
export async function fetchCampaigns(
  query: CampaignQuery = {},
): Promise<Paginated<ShopCampaign>> {
  return (await unwrap(
    publicApi().GET("/api/v1/shop/campaigns/", { params: { query } }),
  )) as Paginated<ShopCampaign>;
}

/** One campaign, or null on 404 so the page can render notFound(). */
export async function fetchCampaign(id: string): Promise<ShopCampaign | null> {
  try {
    return (await unwrap(
      publicApi().GET("/api/v1/shop/campaigns/{id}/", { params: { path: { id } } }),
    )) as ShopCampaign;
  } catch (error) {
    if (isApiError(error) && error.status === 404) return null;
    throw error;
  }
}

/**
 * Map of campaignId → saved-record id for the signed-in customer, so cards can
 * show the right bookmark state and the delete call has the id it needs. Empty
 * when signed out. First page only - a buyer with 20+ saves may not see every
 * card pre-marked on first paint (it corrects on toggle).
 */
export async function fetchSavedMap(): Promise<Map<string, string>> {
  if (!(await hasSession("customer"))) return new Map();
  try {
    const rows = await fetchAllSaved();
    return new Map(rows.map((row) => [row.campaign, row.id]));
  } catch (error) {
    if (isApiError(error) && error.isSessionEnded) return new Map();
    throw error;
  }
}

export async function fetchSaved(): Promise<SavedCampaign[]> {
  return fetchAllSaved();
}

/** Every saved row - the API pages by 25, so follow the pages (up to 500 saved). */
async function fetchAllSaved(): Promise<SavedCampaign[]> {
  const api = await serverApi("customer");
  const rows: SavedCampaign[] = [];
  for (let page = 1; page <= 20; page += 1) {
    const data = (await unwrap(api.GET("/api/v1/shop/saved/", { params: { query: { page } } }))) as Paginated<SavedCampaign>;
    rows.push(...data.results);
    if (!data.next) break;
  }
  return rows;
}

/**
 * GET shop/campaigns/by-code/{code}/ - the campaign behind a short share link
 * (`/c/{code}-{slug}`). Public; 404 for unknown codes and for campaigns that
 * aren't visible (draft, failed, cancelled), which resolve to null here.
 *
 * Raw fetch until `api:sync` brings this path into the generated schema; then
 * switch to `publicApi().GET("/api/v1/shop/campaigns/by-code/{code}/", …)`.
 */
export async function fetchCampaignByCode(code: string): Promise<ShopCampaign | null> {
  const response = await fetch(
    `${env.API_BASE_URL.replace(/\/$/, "")}/api/v1/shop/campaigns/by-code/${encodeURIComponent(code)}/`,
    { headers: { Accept: "application/json" }, cache: "no-store" },
  );
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`by-code lookup failed: ${response.status}`);
  return (await response.json()) as ShopCampaign;
}
