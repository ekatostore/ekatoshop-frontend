"use server";

import { toApiError } from "@/lib/api/errors";
import { rawServerCall } from "@/lib/api/raw-server";
import type { ActionError, ActionResult } from "@/features/auth/types";

import { parseQuote, type PaymentResponse, type Quote } from "./checkout-flow";
import type { CheckoutResult, ShipTo } from "./types";

/**
 * Checkout, server-side so the customer token stays in the httpOnly cookie and
 * the Idempotency-Key rides on a server→Django call. The server picks the tier
 * and computes every amount (S1/S3); the client sends where to deliver and how
 * to pay, plus the total it showed (`expected_total`) so a moved price comes
 * back as 409 quote_changed instead of a surprise charge.
 *
 * Raw calls (not the typed client) until `api:sync` brings the new checkout
 * shape into the generated schema.
 */

export type PayMethod = "momo" | "card" | "saved_card" | "transfer";
export type Destination = { address_id: string } | { region: string } | { ship_to: { pickup: true } };

function fail(error: unknown): { ok: false; error: ActionError } {
  const api = toApiError(error);
  return {
    ok: false,
    error: { code: api.code, detail: api.detail, fieldErrors: api.fieldErrors, retryAfter: api.retryAfter, body: api.body },
  };
}

export interface QuoteInput {
  campaign_id: string;
  quantity: number;
  destination: Destination;
  use_wallet?: boolean;
}

/** POST shop/checkout/quote/ - the server's price for this basket and destination. */
export async function quoteCheckout(input: QuoteInput): Promise<ActionResult<Quote>> {
  try {
    const raw = await rawServerCall<unknown>("customer", "/api/v1/shop/checkout/quote/", {
      method: "POST",
      body: JSON.stringify({ campaign_id: input.campaign_id, quantity: input.quantity, use_wallet: input.use_wallet ?? false, ...input.destination }),
    });
    const quote = parseQuote(raw);
    if (!quote) return { ok: false, error: { code: "unknown", detail: "We couldn’t price this order." } };
    return { ok: true, data: quote };
  } catch (error) {
    return fail(error);
  }
}

export interface PlaceOrderInput {
  campaign_id: string;
  quantity: number;
  /** Only a check: a mismatch comes back as 409 tier_changed. */
  tier_id?: string;
  method: PayMethod;
  phone?: string;
  provider?: "mtn" | "vod" | "atl";
  authorization_id?: string;
  destination: Destination;
  ship_to: ShipTo;
  /** The total the buyer saw; a different server total → 409 quote_changed. */
  expected_total?: string;
  use_wallet: boolean;
}

const LEGACY_CHANNEL: Record<PayMethod, string> = { momo: "mobile_money", card: "card_hosted", saved_card: "card_hosted", transfer: "bank" };

export async function placeOrder(input: PlaceOrderInput, idempotencyKey: string): Promise<ActionResult<CheckoutResult>> {
  try {
    const body: Record<string, unknown> = {
      campaign_id: input.campaign_id,
      quantity: input.quantity,
      method: input.method,
      channel: LEGACY_CHANNEL[input.method],
      ship_to: { ...input.ship_to },
      use_wallet: input.use_wallet,
      // No attribution is tracked yet; "" is the API's "unknown".
      source: "",
      device: "web",
      ...input.destination,
    };
    if (input.tier_id) body.tier_id = input.tier_id;
    if (input.phone) body.phone = input.phone;
    if (input.provider) body.provider = input.provider;
    if (input.authorization_id) body.authorization_id = input.authorization_id;
    if (input.expected_total) body.expected_total = input.expected_total;
    const data = await rawServerCall<CheckoutResult>("customer", "/api/v1/shop/orders/", {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "Idempotency-Key": idempotencyKey },
    });
    return { ok: true, data };
  } catch (error) {
    return fail(error);
  }
}

/** Pay again on the same unpaid order - resend a prompt or switch method (S5). */
export async function payOrder(
  orderId: string,
  /** `purpose: "delivery"` pays a pricier-address difference (A11); omitted = the order itself. */
  input: { method: PayMethod; phone?: string; provider?: "mtn" | "vod" | "atl"; authorization_id?: string; purpose?: "order" | "quantity" | "delivery" },
): Promise<ActionResult<PaymentResponse>> {
  try {
    const data = await rawServerCall<{ payment?: PaymentResponse } & PaymentResponse>("customer", `/api/v1/shop/orders/${encodeURIComponent(orderId)}/pay/`, {
      method: "POST",
      body: JSON.stringify(input),
    });
    return { ok: true, data: data.payment ?? data };
  } catch (error) {
    return fail(error);
  }
}

/** Some numbers are asked for a one-time code instead of a phone prompt (`send_otp`). */
export async function submitMomoOtp(reference: string, otp: string): Promise<ActionResult<PaymentResponse>> {
  try {
    const data = await rawServerCall<PaymentResponse>("customer", `/api/v1/shop/payments/${encodeURIComponent(reference)}/otp/`, {
      method: "POST",
      body: JSON.stringify({ otp }),
    });
    return { ok: true, data };
  } catch (error) {
    return fail(error);
  }
}

/** Save the delivery address the first time, so the next checkout is one tap. */
export async function saveAddress(input: { line1: string; city: string; region: string; contact_phone: string }): Promise<ActionResult<{ id: string }>> {
  try {
    const data = await rawServerCall<{ id: string }>("customer", "/api/v1/shop/addresses/", {
      method: "POST",
      body: JSON.stringify({ ...input, label: "Home", is_default: true }),
    });
    return { ok: true, data: { id: data.id } };
  } catch (error) {
    return fail(error);
  }
}
