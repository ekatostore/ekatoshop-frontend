"use server";

import { revalidatePath } from "next/cache";

import type { ActionError, ActionResult } from "@/features/auth/types";
import { toApiError } from "@/lib/api/errors";
import { rawServerCall, rawServerJson } from "@/lib/api/raw-server";

import type { NotifPrefs } from "./server";
import type { UploadSignature } from "@/features/uploads/types";

/** Account writes (docs/API-GAPS-ACCOUNT-ORDERS.md A6–A12). Every failure comes back as the API's own message. */

function fail(error: unknown): { ok: false; error: ActionError } {
  const e = toApiError(error);
  const unavailable = e.status === 405;
  const gone = e.status === 404;
  return {
    ok: false,
    error: {
      code: unavailable ? "not_available" : e.code,
      detail: unavailable ? "This isn’t available right now - please try again later or contact support." : gone ? "We couldn’t find that any more - refresh the page and try again." : e.detail,
      fieldErrors: e.fieldErrors,
      body: e.body,
    },
  };
}

async function call<T>(path: string, init: RequestInit, revalidate: string[] = []): Promise<ActionResult<T>> {
  try {
    const data = await rawServerCall<T>("customer", path, init);
    for (const p of revalidate) revalidatePath(p);
    return { ok: true, data };
  } catch (error) {
    return fail(error);
  }
}

/* Profile (A6) */
export async function updateProfile(input: { full_name: string; email: string; language: string }) {
  return call<unknown>("/api/v1/auth/customer/me/", { method: "PATCH", body: JSON.stringify(input) }, ["/account"]);
}

/* Notification preferences (A7) */
export async function saveNotifPrefs(patch: Partial<NotifPrefs>) {
  return call<NotifPrefs>("/api/v1/shop/me/notification-prefs/", { method: "PATCH", body: JSON.stringify(patch) }, ["/account"]);
}

/* Addresses (A10) */
export interface AddressInput {
  label?: string;
  recipient_name: string;
  contact_phone: string;
  region: string;
  city: string;
  line1: string;
  area: string;
  notes?: string;
  is_default: boolean;
}

export async function saveAddress(input: AddressInput, id?: string) {
  const path = id ? `/api/v1/shop/addresses/${encodeURIComponent(id)}/` : "/api/v1/shop/addresses/";
  return call<{ id: string }>(path, { method: id ? "PATCH" : "POST", body: JSON.stringify(input) }, ["/account", "/account/addresses"]);
}

export async function deleteAddress(id: string) {
  return call<unknown>(`/api/v1/shop/addresses/${encodeURIComponent(id)}/`, { method: "DELETE" }, ["/account", "/account/addresses"]);
}

export async function makeDefaultAddress(id: string) {
  return call<unknown>(`/api/v1/shop/addresses/${encodeURIComponent(id)}/`, { method: "PATCH", body: JSON.stringify({ is_default: true }) }, ["/account", "/account/addresses"]);
}

/** Fee + typical delivery for a region (A10). */
export async function previewDeliveryFee(region: string): Promise<{ fee: number; typical_days: { min: number; max: number } | null } | null> {
  try {
    const d = await rawServerJson<{ fee: string | number; typical_days?: { min: number; max: number } | null }>("customer", "/api/v1/shop/delivery-fee/", { query: { region } });
    const fee = Number(d.fee);
    return Number.isFinite(fee) ? { fee, typical_days: d.typical_days ?? null } : null;
  } catch {
    return null;
  }
}

/* Payment methods (A8, D7: ₵1 prompt, refunded) */

/** A verification in progress: the ₵1 charge's reference and where it stands. */
export interface Verification {
  reference: string;
  status?: string;
  charge_status?: string | null;
  display_text?: string | null;
}

function readVerification(d: unknown): Verification | null {
  const o = (d ?? {}) as Record<string, unknown>;
  const inner = (o.verification ?? o.payment ?? o) as Record<string, unknown>;
  const reference = inner.reference ?? o.reference;
  if (typeof reference !== "string" || !reference) return null;
  return { reference, status: inner.status as string | undefined, charge_status: (inner.charge_status as string | null) ?? null, display_text: (inner.display_text as string | null) ?? null };
}

export async function addMomoMethod(input: { phone: string; provider: "mtn" | "vod" | "atl" }): Promise<ActionResult<Verification>> {
  const r = await call<unknown>("/api/v1/shop/payment-methods/momo/", { method: "POST", body: JSON.stringify(input) }, []);
  if (!r.ok) return r;
  const v = readVerification(r.data);
  return v ? { ok: true, data: v } : { ok: false, error: { code: "unexpected", detail: "We couldn’t start the ₵1 check. Please try again." } };
}

export async function verifyMethodOtp(reference: string, otp: string): Promise<ActionResult<Verification>> {
  const r = await call<unknown>(`/api/v1/shop/payment-methods/verifications/${encodeURIComponent(reference)}/otp/`, { method: "POST", body: JSON.stringify({ otp }) }, []);
  if (!r.ok) return r;
  return { ok: true, data: readVerification(r.data) ?? { reference } };
}

export async function addCardMethod() {
  return call<{ access_code: string; reference?: string; authorization_url?: string }>("/api/v1/shop/payment-methods/card/", { method: "POST", body: "{}" }, []);
}

export async function removePaymentMethod(id: string) {
  return call<unknown>(`/api/v1/shop/payment-methods/${encodeURIComponent(id)}/`, { method: "DELETE" }, ["/account", "/account/payments"]);
}

export async function makeDefaultMethod(id: string) {
  return call<unknown>(`/api/v1/shop/payment-methods/${encodeURIComponent(id)}/`, { method: "PATCH", body: JSON.stringify({ is_default: true }) }, ["/account", "/account/payments"]);
}

export async function refreshPaymentMethods() {
  revalidatePath("/account");
  revalidatePath("/account/payments");
}

/* Phone change (A6): code to the new number, then switch (other sessions are signed out). */
export async function startPhoneChange(phone: string, challengeToken?: string) {
  const body = challengeToken ? { phone, challenge_token: challengeToken } : { phone };
  return call<{ detail?: string }>("/api/v1/auth/customer/change-phone/", { method: "POST", body: JSON.stringify(body) }, []);
}

export async function verifyPhoneChange(code: string) {
  return call<unknown>("/api/v1/auth/customer/change-phone/verify/", { method: "POST", body: JSON.stringify({ code }) }, ["/account"]);
}

/* Orders (A11, A12) */
/**
 * Change the delivery address (A11). Cheaper → credit; pricier → paid from credit
 * when it covers it, else 402 `fee_difference` and the change is held 30 minutes
 * for `payOrder(…, { purpose: "delivery" })`.
 */
export async function changeOrderAddress(orderId: string, addressId: string, useWallet = true) {
  return call<Record<string, unknown>>(`/api/v1/shop/orders/${encodeURIComponent(orderId)}/ship-to/`, { method: "PATCH", body: JSON.stringify({ address_id: addressId, use_wallet: useWallet }) }, [`/orders/${orderId}`]);
}

export async function emailReceipt(orderId: string) {
  return call<{ detail?: string }>(`/api/v1/shop/orders/${encodeURIComponent(orderId)}/receipt/email/`, { method: "POST", body: "{}" }, []);
}

/* Feed (A16) - best effort; the badge also clears with "Mark all read". */
export async function markFeedItemRead(id: string) {
  return call<unknown>(`/api/v1/shop/notifications/${encodeURIComponent(id)}/read/`, { method: "POST", body: "{}" }, []);
}

/* Profile photo */
/** Sign a direct upload into this buyer's own avatar folder. */
export async function signAvatarUpload(): Promise<ActionResult<UploadSignature>> {
  return call<UploadSignature>("/api/v1/shop/uploads/sign/", { method: "POST", body: JSON.stringify({ purpose: "avatars" }) }, []);
}

/** Save the uploaded photo's URL, or "" to go back to initials. */
export async function saveAvatar(avatarUrl: string) {
  return call<unknown>("/api/v1/auth/customer/me/", { method: "PATCH", body: JSON.stringify({ avatar_url: avatarUrl }) }, ["/account"]);
}
