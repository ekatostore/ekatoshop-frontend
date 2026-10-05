import "server-only";

import { getSupplier } from "@/features/catalog/queries";
import { listCampaigns } from "@/features/ops-campaigns/queries";
import type { CampaignAdmin } from "@/features/ops-campaigns/types";
import { listAdminOrders } from "@/features/ops-orders/queries";
import { rawServerJson } from "@/lib/api/raw-server";

import { listPurchaseOrders } from "./queries";

/**
 * The MOQ actions queue: campaigns whose committed units have reached MOQ and
 * that have no purchase order yet - "ready to order".
 *
 * Assembled from existing endpoints until the API offers it directly (see the
 * gap list: a `ready_for_po` filter and a PO preview):
 *   GET campaigns/?status__in=target_met,live,closing&ordering=-progress
 *   GET fulfillment/purchase-orders/?campaign=  (already issued? skip)
 *   GET orders/?campaign=&status=awaiting_moq&escrow_state=held (order count)
 *   GET catalog/suppliers/{id}/ (lead time, incoterm, city)
 *   GET fulfillment/purchase-orders/preview/?campaign_id= (proposed)
 */

/** Proposed preview response - every figure the confirm dialog shows, computed server-side. */
export interface PoPreview {
  next_po_code: string;
  orders_count: number;
  lines: { description: string; units: number; unit_cost_cny: string; amount_cny: string }[];
  freight_duty_est_ghs: string | null;
  po_total_ghs: string;
  funds_to_release_ghs: string;
  gross_margin_ghs: string;
  gross_margin_pct: string;
}

export interface MoqCandidate {
  campaign: CampaignAdmin;
  /** Held, awaiting-MOQ orders that will move to "Ordered from supplier". */
  ordersCount: number;
  supplier: {
    name: string;
    /** "lead 18–24d · FOB Guangzhou". */
    terms: string | null;
  };
  preview: PoPreview | null;
}

function supplierTerms(s: Awaited<ReturnType<typeof getSupplier>>): string | null {
  if (!s) return null;
  const lead =
    s.lead_time_min != null && s.lead_time_max != null
      ? `lead ${s.lead_time_min}–${s.lead_time_max}d`
      : s.lead_time_max != null
        ? `lead ${s.lead_time_max}d`
        : null;
  const incoterm = s.incoterm ? [s.incoterm, s.city].filter(Boolean).join(" ") : null;
  return [lead, incoterm].filter(Boolean).join(" · ") || null;
}

async function hasPurchaseOrder(campaignId: string): Promise<boolean> {
  try {
    const page = await listPurchaseOrders({ campaign: campaignId });
    return page.count > 0;
  } catch {
    // Can't tell (no shipments:view). Show it; the issue endpoint refuses duplicates.
    return false;
  }
}

async function heldOrderCount(campaign: CampaignAdmin): Promise<number> {
  try {
    const page = await listAdminOrders({ campaign: campaign.id, status: "awaiting_moq", escrow_state: "held" });
    return page.count;
  } catch {
    return campaign.participants_count;
  }
}

export async function listMoqCandidates(): Promise<MoqCandidate[]> {
  const page = await listCampaigns({
    status__in: ["target_met", "live", "closing"],
    ordering: "-progress",
  });
  const reached = page.results.filter(
    (c) => c.moq_target > 0 && c.committed_units >= c.moq_target && c.status !== "cancelled",
  );

  const rows = await Promise.all(
    reached.map(async (campaign) => {
      if (await hasPurchaseOrder(campaign.id)) return null;
      const [ordersCount, supplier, preview] = await Promise.all([
        heldOrderCount(campaign),
        campaign.supplier ? getSupplier(campaign.supplier).catch(() => null) : Promise.resolve(null),
        rawServerJson<PoPreview>("staff", "/api/v1/fulfillment/purchase-orders/preview/", {
          query: { campaign_id: campaign.id },
        }).catch(() => null),
      ]);
      if (ordersCount === 0) return null;
      return {
        campaign,
        ordersCount: preview?.orders_count ?? ordersCount,
        supplier: {
          name: campaign.supplier_name || supplier?.company_name || "Supplier",
          terms: supplierTerms(supplier),
        },
        preview,
      } satisfies MoqCandidate;
    }),
  );
  return rows.filter((r): r is MoqCandidate => r !== null);
}

/**
 * How many campaigns wait in MOQ actions - counted by the backend with the same
 * rules as listMoqCandidates (reached MOQ, no PO yet, paid orders waiting), so
 * the sidebar badge can't show "1" over an empty page. Null if unavailable.
 */
export async function moqQueueCount(): Promise<number | null> {
  const r = await rawServerJson<{ count: number }>("staff", "/api/v1/campaigns/campaigns/moq-queue/count/").catch(() => null);
  return typeof r?.count === "number" ? r.count : null;
}
