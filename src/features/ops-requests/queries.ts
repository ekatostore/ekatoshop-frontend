import "server-only";

import type { Paginated } from "@/features/shop/types";
import { rawServerCall } from "@/lib/api/raw-server";

import type { DemandCounts, DemandGroup, DemandRow, DemandTab } from "./types";

const BASE = "/api/v1/engagement/product-requests";

export async function listDemand(params: { status?: DemandTab; search?: string; ordering?: "people" | "recent" | "oldest"; page?: number } = {}) {
  return rawServerCall<Paginated<DemandRow>>("staff", `${BASE}/demand/`, {
    query: { status: params.status ?? "active", search: params.search || undefined, ordering: params.ordering, page: params.page },
  });
}

export async function demandCounts(): Promise<DemandCounts | null> {
  return rawServerCall<DemandCounts>("staff", `${BASE}/demand/counts/`).catch(() => null);
}

export async function getDemandGroup(id: string): Promise<DemandGroup | null> {
  return rawServerCall<DemandGroup>("staff", `${BASE}/${encodeURIComponent(id)}/group/`).catch(() => null);
}

export async function similarDemand(id: string): Promise<DemandRow[]> {
  return rawServerCall<DemandRow[]>("staff", `${BASE}/${encodeURIComponent(id)}/similar/`).catch(() => []);
}

/** Campaigns a request group can be linked to (newest first). */
export async function linkableCampaigns(): Promise<{ id: string; code: string; title: string; status: string }[]> {
  const page = await rawServerCall<Paginated<{ id: string; code: string; title: string; status: string }>>(
    "staff",
    "/api/v1/campaigns/campaigns/",
    { query: { status__in: "live,closing,draft", ordering: "-created_at" } },
  ).catch(() => null);
  return page?.results ?? [];
}
