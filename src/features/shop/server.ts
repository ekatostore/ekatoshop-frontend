import "server-only";

import { env } from "@/env";
import { rawServerJson } from "@/lib/api/raw-server";
import { hasSession } from "@/lib/auth/session";

import type { Paginated, ShopCampaign, ShopCategory, ShopCategoryPage } from "./types";

/**
 * Server reads for the storefront pages. Public reads are cached briefly at
 * the Next data layer (the catalogue changes by the minute, not the second);
 * signed-in reads are per request.
 */

const API = () => env.API_BASE_URL.replace(/\/$/, "");
const PAGE_LIMIT = 8; // 8 × 25 = 200 visible campaigns - far above today's catalogue

/** Every visible campaign (live, closing, target met, plus ones closed in the last 30 days). Cached 15s; on failure, an empty list the page can explain. */
export async function fetchCatalog(): Promise<{ campaigns: ShopCampaign[]; ok: boolean }> {
  const out: ShopCampaign[] = [];
  try {
    for (let page = 1; page <= PAGE_LIMIT; page++) {
      const res = await fetch(`${API()}/api/v1/shop/campaigns/?page=${page}&include_closed=true`, {
        headers: { Accept: "application/json" },
        next: { revalidate: 15, tags: ["shop-catalog"] },
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) return { campaigns: out, ok: page > 1 };
      const data = (await res.json()) as Paginated<ShopCampaign> | ShopCampaign[];
      const rows = Array.isArray(data) ? data : data.results;
      out.push(...rows);
      if (Array.isArray(data) || !data.next) break;
    }
    return { campaigns: out, ok: true };
  } catch {
    return { campaigns: out, ok: out.length > 0 };
  }
}

export async function fetchCategoryList(): Promise<ShopCategory[]> {
  try {
    const res = await fetch(`${API()}/api/v1/shop/categories/`, { headers: { Accept: "application/json" }, next: { revalidate: 60 }, signal: AbortSignal.timeout(4000) });
    if (!res.ok) return [];
    const data = (await res.json()) as ShopCategory[] | Paginated<ShopCategory>;
    return Array.isArray(data) ? data : data.results;
  } catch {
    return [];
  }
}

export interface ShopSummary {
  open_commitments: number;
  funds_held_ghs: string | number;
  refund_pending_ghs: string | number;
}

/** "Your open commitments · Held for you" (backend C12). Null signed out or on failure. */
export async function fetchShopSummary(): Promise<ShopSummary | null> {
  if (!(await hasSession("customer"))) return null;
  try {
    return await rawServerJson<ShopSummary>("customer", "/api/v1/shop/me/summary/");
  } catch {
    return null;
  }
}

export interface ShopAddress {
  id: string;
  label: string;
  line1: string;
  line2: string;
  area: string;
  city: string;
  region: string;
  contact_phone: string;
  delivery_fee: string | null;
  is_default: boolean;
  /* Proposed (A10) */
  recipient_name?: string | null;
  notes?: string | null;
  open_orders_count?: number | null;
}

export async function fetchAddresses(): Promise<ShopAddress[]> {
  try {
    const data = await rawServerJson<ShopAddress[] | Paginated<ShopAddress>>("customer", "/api/v1/shop/addresses/");
    return Array.isArray(data) ? data : data.results;
  } catch {
    return [];
  }
}

export interface SavedCard {
  id: string;
  brand: string;
  last4: string;
  exp_month: number | string;
  exp_year: number | string;
}

/** Saved Paystack cards (gap S5) - empty until the endpoint exists. */
type RawMethod = SavedCard & { type?: "momo" | "card"; provider?: string | null; masked?: string | null; is_default?: boolean };

async function fetchMethods(): Promise<RawMethod[]> {
  try {
    const data = await rawServerJson<RawMethod[] | Paginated<RawMethod>>("customer", "/api/v1/shop/payment-methods/");
    return Array.isArray(data) ? data : data.results;
  } catch {
    return [];
  }
}

/** Saved cards only - the list also holds verified MoMo wallets now (A8). */
export async function fetchSavedCards(): Promise<SavedCard[]> {
  return (await fetchMethods()).filter((m) => m.type !== "momo");
}

export interface SavedWallet {
  id: string;
  provider: "mtn" | "vod" | "atl" | null;
  masked: string;
  is_default: boolean;
}

/** Verified MoMo wallets (A8), payable at checkout with `method: "momo"` + `authorization_id`. */
export async function fetchSavedWallets(): Promise<SavedWallet[]> {
  return (await fetchMethods())
    .filter((m) => m.type === "momo")
    .map((m) => ({ id: m.id, provider: m.provider === "mtn" || m.provider === "vod" || m.provider === "atl" ? m.provider : null, masked: m.masked ?? "", is_default: Boolean(m.is_default) }));
}

export interface ProductRequestRow {
  id: string;
  product_text: string;
  link?: string | null;
  photo_url?: string | null;
  willing_price?: string | null;
  quantity?: number | null;
  status: string;
  created_at: string;
  people_asking?: number | null;
  /** Requests are kept 90 days (S6). */
  expires_at?: string | null;
  campaign?: { id: string; code: string; unit_price_ghs: string; opened_at: string } | null;
}

export async function fetchMyRequests(): Promise<ProductRequestRow[]> {
  try {
    const data = await rawServerJson<Paginated<ProductRequestRow> | ProductRequestRow[]>("customer", "/api/v1/shop/product-requests/");
    return Array.isArray(data) ? data : data.results;
  } catch {
    return [];
  }
}

export interface RestockRow {
  id: string;
  campaign: string | null;
  product: string | null;
  channel: string;
  created_at: string;
}

export async function fetchRestocks(): Promise<RestockRow[]> {
  try {
    const data = await rawServerJson<Paginated<RestockRow> | RestockRow[]>("customer", "/api/v1/shop/restock/");
    return Array.isArray(data) ? data : data.results;
  } catch {
    return [];
  }
}

/** Unread notifications for the bell (S15). 0 signed out or on failure. */
export async function fetchUnreadCount(): Promise<number> {
  if (!(await hasSession("customer"))) return 0;
  try {
    const d = await rawServerJson<number | { count?: number; unread?: number; unread_count?: number }>("customer", "/api/v1/shop/notifications/unread-count/");
    const n = typeof d === "number" ? d : (d.count ?? d.unread ?? d.unread_count ?? 0);
    return Number.isFinite(n) ? Math.max(0, n) : 0;
  } catch {
    return 0;
  }
}

/** One category page by slug (404 or a network problem -> null). */
export async function fetchCategoryPage(slug: string): Promise<ShopCategoryPage | null> {
  try {
    const res = await fetch(`${API()}/api/v1/shop/categories/${encodeURIComponent(slug)}/`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(4000),
    });
    return res.ok ? ((await res.json()) as ShopCategoryPage) : null;
  } catch {
    return null;
  }
}
