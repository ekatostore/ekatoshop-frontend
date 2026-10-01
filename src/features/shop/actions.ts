"use server";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/features/auth/types";
import { toApiError } from "@/lib/api/errors";
import { rawServerCall } from "@/lib/api/raw-server";

import { applyCatalog, parseCatalogQuery } from "./catalog";
import { fetchCatalog, fetchCategoryList, type ProductRequestRow } from "./server";
import type { UploadSignature } from "@/features/uploads/types";

import type { ShopCampaign } from "./types";

function fail(error: unknown): { ok: false; error: { code: string; detail: string; fieldErrors?: Record<string, string[]> } } {
  const e = toApiError(error);
  return { ok: false, error: { code: e.code, detail: e.detail, fieldErrors: e.fieldErrors } };
}

/** "Notify me when it reopens" - SMS by default. */
export async function subscribeRestock(campaignId: string): Promise<ActionResult> {
  try {
    await rawServerCall("customer", "/api/v1/shop/restock/", { method: "POST", body: JSON.stringify({ campaign: campaignId, channel: "sms" }) });
    revalidatePath("/requests");
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

export async function removeRestock(id: string): Promise<ActionResult> {
  try {
    await rawServerCall("customer", `/api/v1/shop/restock/${encodeURIComponent(id)}/`, { method: "DELETE" });
    revalidatePath("/requests");
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

export interface RequestInput {
  product_text: string;
  link?: string;
  photo_url?: string;
  willing_price?: string;
  quantity?: number;
}

export async function createProductRequest(input: RequestInput): Promise<ActionResult<ProductRequestRow>> {
  try {
    const body: Record<string, unknown> = { product_text: input.product_text.trim() };
    if (input.link?.trim()) body.link = input.link.trim();
    if (input.photo_url) body.photo_url = input.photo_url;
    if (input.willing_price) body.willing_price = input.willing_price;
    if (input.quantity) body.quantity = input.quantity;
    const row = await rawServerCall<ProductRequestRow>("customer", "/api/v1/shop/product-requests/", { method: "POST", body: JSON.stringify(body) });
    revalidatePath("/requests");
    return { ok: true, data: row };
  } catch (error) {
    return fail(error);
  }
}

/** Signed Cloudinary upload for a request photo (S6: requests/<customer>, images ≤ 5 MB, 20/hour). */
export async function signRequestPhoto(): Promise<ActionResult<UploadSignature>> {
  try {
    const data = await rawServerCall<UploadSignature>("customer", "/api/v1/shop/uploads/sign/", { method: "POST", body: JSON.stringify({}) });
    return { ok: true, data };
  } catch (error) {
    return fail(error);
  }
}

/** "While you wait": up to two live campaigns that match the request. */
export async function similarCampaigns(text: string): Promise<ShopCampaign[]> {
  const [{ campaigns }, categories] = await Promise.all([fetchCatalog(), fetchCategoryList()]);
  const words = text.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
  const now = new Date();
  // Try the full phrase, then the most distinctive single words.
  for (const q of [text, ...words.sort((a, b) => b.length - a.length)]) {
    const r = applyCatalog(campaigns, parseCatalogQuery({ q }), { now, categories });
    if (r.total) return r.results.slice(0, 2);
  }
  return [];
}

/** POST shop/notifications/read-all/ (S15). */
export async function markAllNotificationsRead(): Promise<ActionResult> {
  try {
    await rawServerCall("customer", "/api/v1/shop/notifications/read-all/", { method: "POST" });
    revalidatePath("/", "layout");
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}
