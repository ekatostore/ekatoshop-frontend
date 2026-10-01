import "server-only";

import { isApiError } from "@/lib/api/errors";
import { rawServerJson } from "@/lib/api/raw-server";
import { normalizeOrder, normalizeRefund, type OrderGroup, type OrderRefund, type OrderX, type TrackingX } from "@/features/orders/order-view";
import { fetchCampaign } from "@/features/shop/queries";
import { fetchCatalog } from "@/features/shop/server";
import type { Paginated, ShopCampaign } from "@/features/shop/types";

import { toFeed, type FeedItem, type RawNotification } from "./feed";

/**
 * Signed-in reads for the account and order screens. Each degrades to empty /
 * null when its backend part (docs/API-GAPS-ACCOUNT-ORDERS.md) isn't there
 * yet, so the page hides that piece instead of failing.
 */

const rows = <T,>(d: Paginated<T> | T[]): T[] => (Array.isArray(d) ? d : d.results);
const missing = (e: unknown) => isApiError(e) && (e.status === 404 || e.status === 405);

type RawOrder = Parameters<typeof normalizeOrder>[0];

async function allPages(path: string, max = 10): Promise<OrderX[]> {
  const out: OrderX[] = [];
  for (let page = 1; page <= max; page++) {
    const d = await rawServerJson<Paginated<RawOrder>>("customer", `${path}${path.includes("?") ? "&" : "?"}page=${page}`);
    out.push(...d.results.map(normalizeOrder));
    if (!d.next) break;
  }
  return out.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
}

/** Every order, newest first (a buyer has dozens at most). */
export function fetchAllOrders(): Promise<OrderX[]> {
  return allPages("/api/v1/shop/orders/");
}

/** One tab of "My orders" (A3). */
export function fetchOrderGroup(group: OrderGroup): Promise<OrderX[]> {
  return allPages(`/api/v1/shop/orders/?group=${group}`, 5);
}

/** Tab counts (A3). Null if the endpoint can't be read - callers count locally then. */
export async function fetchOrderCounts(): Promise<Record<OrderGroup, number> | null> {
  try {
    const raw = await rawServerJson<Record<string, unknown>>("customer", "/api/v1/shop/orders/counts/");
    const c = (raw.counts && typeof raw.counts === "object" ? raw.counts : raw) as Record<string, unknown>;
    const n = (k: string) => (Number.isFinite(Number(c[k])) ? Number(c[k]) : 0);
    return { open: n("open"), in_transit: n("in_transit"), completed: n("completed"), refunds: n("refunds") };
  } catch {
    return null;
  }
}

export async function fetchOrderX(id: string): Promise<OrderX | null> {
  try {
    return normalizeOrder(await rawServerJson<RawOrder>("customer", `/api/v1/shop/orders/${encodeURIComponent(id)}/`));
  } catch (e) {
    if (isApiError(e) && e.status === 404) return null;
    throw e;
  }
}

export async function fetchTrackingX(id: string): Promise<TrackingX | null> {
  try {
    const t = await rawServerJson<TrackingX>("customer", `/api/v1/shop/orders/${encodeURIComponent(id)}/tracking/`);
    return t.stage || t.stages?.length ? t : null;
  } catch {
    return null;
  }
}

export type BuyerRefund = OrderRefund & { id: string; order: string; order_code: string; campaign_title: string; amount: string; can_take_store_credit?: boolean };

export async function fetchRefunds(): Promise<BuyerRefund[]> {
  try {
    return rows(await rawServerJson<Paginated<BuyerRefund> | BuyerRefund[]>("customer", "/api/v1/shop/refunds/")).map((r) => normalizeRefund(r));
  } catch {
    return [];
  }
}

export interface PaymentMethod {
  id: string;
  type: "momo" | "card";
  provider?: string | null;
  brand?: string | null;
  masked?: string | null;
  last4?: string | null;
  exp_month?: number | string | null;
  exp_year?: number | string | null;
  account_name?: string | null;
  is_default?: boolean;
}

/** Saved cards (S5) and, once A8 lands, verified MoMo wallets. */
export async function fetchPaymentMethods(): Promise<PaymentMethod[]> {
  try {
    const list = rows(await rawServerJson<Paginated<PaymentMethod> | PaymentMethod[]>("customer", "/api/v1/shop/payment-methods/"));
    return list.map((m) => ({ ...m, type: m.type ?? "card" }));
  } catch {
    return [];
  }
}

export interface NotifPrefs {
  moq_reached: boolean;
  shipping_updates: boolean;
  closing_soon: boolean;
  marketing_whatsapp: boolean;
}

/** Null until A7 exists - the toggles hide rather than pretend. */
export async function fetchNotifPrefs(): Promise<NotifPrefs | null> {
  try {
    return await rawServerJson<NotifPrefs>("customer", "/api/v1/shop/me/notification-prefs/");
  } catch {
    return null;
  }
}

/** The update feed (A1), optionally one category, filtered by the API. */
export async function fetchFeed(category?: string): Promise<FeedItem[]> {
  try {
    const q = category && category !== "all" ? `?category=${encodeURIComponent(category)}` : "";
    return toFeed(rows(await rawServerJson<Paginated<RawNotification> | RawNotification[]>("customer", `/api/v1/shop/notifications/${q}`)));
  } catch (e) {
    if (missing(e)) return [];
    throw e;
  }
}

export interface SavedRow {
  id: string;
  title: string;
  campaignId: string;
  card: { status: string; unit_price_ghs: number | null; committed_units: number; moq_target: number; deadline: string; closed_at: string | null; image_url: string | null } | null;
}

type RawSaved = { id: string; campaign: string; campaign_title: string; campaign_card?: { status: string; unit_price_ghs?: string | number | null; committed_units: number; moq_target: number; deadline: string; closed_at?: string | null; image_url?: string | null } | null };

/** Saved campaigns with their live numbers (A14 `campaign_card`; catalogue lookup for any row without one). */
export async function fetchSavedRows(): Promise<SavedRow[]> {
  try {
    const saved = rows(await rawServerJson<Paginated<RawSaved> | RawSaved[]>("customer", "/api/v1/shop/saved/"));
    const bare = saved.filter((s) => !s.campaign_card);
    const byId = new Map<string, ShopCampaign>();
    if (bare.length) {
      const { campaigns } = await fetchCatalog();
      for (const c of campaigns) byId.set(c.id, c);
      const fetched = await Promise.all(bare.filter((s) => !byId.has(s.campaign)).slice(0, 8).map((s) => fetchCampaign(s.campaign).catch(() => null)));
      for (const c of fetched) if (c) byId.set(c.id, c);
    }
    return saved.map((s) => {
      if (s.campaign_card) {
        const c = s.campaign_card;
        return { id: s.id, title: s.campaign_title, campaignId: s.campaign, card: { status: c.status, unit_price_ghs: c.unit_price_ghs !== null && c.unit_price_ghs !== undefined ? Number(c.unit_price_ghs) : null, committed_units: c.committed_units, moq_target: c.moq_target, deadline: c.deadline, closed_at: c.closed_at ?? null, image_url: c.image_url ?? null } };
      }
      const c = byId.get(s.campaign);
      return { id: s.id, title: s.campaign_title, campaignId: s.campaign, card: c ? { status: c.status, unit_price_ghs: null, committed_units: c.committed_units, moq_target: c.moq_target, deadline: c.deadline, closed_at: c.closed_at ?? null, image_url: c.images[0]?.url ?? null } : null };
    });
  } catch {
    return [];
  }
}

/** A12 receipt JSON, unparsed - `normalizeReceipt` reads it. Null if it can't be fetched. */
export async function fetchReceiptRaw(orderId: string): Promise<unknown | null> {
  try {
    return await rawServerJson<unknown>("customer", `/api/v1/shop/orders/${encodeURIComponent(orderId)}/receipt/`);
  } catch {
    return null;
  }
}

/** Regions with common towns (A10), for the address form's town suggestions. */
export async function fetchRegions(): Promise<Array<{ name: string; towns: string[] }>> {
  try {
    const d = await rawServerJson<unknown>("customer", "/api/v1/shop/regions/");
    const list = Array.isArray(d) ? d : ((d as { results?: unknown[]; regions?: unknown[] }).results ?? (d as { regions?: unknown[] }).regions ?? []);
    return list
      .map((r) => (typeof r === "string" ? { name: r, towns: [] } : { name: String((r as { name?: string; region?: string }).name ?? (r as { region?: string }).region ?? ""), towns: ((r as { towns?: unknown[] }).towns ?? []).map((t) => (typeof t === "string" ? t : String((t as { name?: string }).name ?? ""))).filter(Boolean) }))
      .filter((r) => r.name);
  } catch {
    return [];
  }
}

export interface AccountSummary {
  open_commitments?: number;
  funds_held_ghs?: string | number;
  refund_pending_ghs?: string | number;
  open_orders?: number;
  in_transit?: number;
  completed?: number;
  refunds_pending?: number;
  saved_count?: number;
  saved_vs_retail_ghs?: string | number;
}

export async function fetchAccountSummary(): Promise<AccountSummary | null> {
  try {
    return await rawServerJson<AccountSummary>("customer", "/api/v1/shop/me/summary/");
  } catch {
    return null;
  }
}
