"use server";

import { toApiError } from "@/lib/api/errors";
import { rawServerCall } from "@/lib/api/raw-server";
import { serverApi, unwrap } from "@/lib/api/server";
import type { ActionError, ActionResult } from "@/features/auth/types";

import type { HoldReasonCode } from "./format";
import type { PaymentChannel } from "./types";

/**
 * Staff order actions. `holdOrder` and `recordManualPayment` hit documented
 * endpoints; quantity change, staff cancel and message-buyer call endpoints
 * the designs need but the API doesn't have yet (see the gap list). Those
 * return a clear "not available yet" error on 404/405 instead of failing
 * silently.
 */

const MISSING = "This action needs a backend endpoint that isn't live yet.";

function fail(error: unknown): { ok: false; error: ActionError } {
  const api = toApiError(error);
  const missing = api.status === 404 || api.status === 405;
  return {
    ok: false,
    error: {
      code: missing ? "not_available" : api.code,
      detail: missing ? MISSING : api.detail,
      fieldErrors: api.fieldErrors,
      retryAfter: api.retryAfter,
    },
  };
}

export interface HoldInput {
  held: boolean;
  /** Human-readable reason, logged on the order. */
  reason: string;
  /** Requested (gap): structured reason, staff-only note, and whether to send `on_hold`. */
  reasonCode?: HoldReasonCode;
  note?: string;
  notifyBuyer?: boolean;
}

/**
 * POST orders/{id}/hold/. Today the API stores `held` + `reason` only, so the
 * staff note is folded into `reason` to keep it in the activity log; the
 * structured fields ride along for when the backend accepts them.
 */
export async function holdOrder(id: string, input: HoldInput): Promise<ActionResult> {
  const reason = input.held
    ? [input.reason.trim(), input.note?.trim()].filter(Boolean).join(": ")
    : "";
  const extra = input.held
    ? { reason_code: input.reasonCode ?? "", note: input.note ?? "", notify_buyer: Boolean(input.notifyBuyer) }
    : { reason_code: "", note: "", notify_buyer: Boolean(input.notifyBuyer) };
  try {
    const api = await serverApi("staff");
    await unwrap(
      api.POST("/api/v1/orders/{id}/hold/", {
        params: { path: { id } },
        body: { held: input.held, reason, ...extra },
      }),
    );
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

export interface ManualPaymentInput {
  amount?: string;
  channel?: PaymentChannel;
  reference?: string;
  note?: string;
  /** Network or processor, e.g. "mtn_momo". Blank when not captured. */
  provider?: string;
}

export async function recordManualPayment(
  id: string,
  input: ManualPaymentInput,
): Promise<ActionResult<{ status: string }>> {
  try {
    const api = await serverApi("staff");
    const data = (await unwrap(
      api.POST("/api/v1/orders/{id}/record-payment/", {
        params: { path: { id } },
        body: {
          ...(input.amount ? { amount: input.amount } : {}),
          channel: input.channel ?? "mobile_money",
          reference: input.reference ?? "",
          note: input.note ?? "",
          provider: input.provider ?? "",
        },
      }),
    )) as { status: string };
    return { ok: true, data: { status: data.status } };
  } catch (error) {
    return fail(error);
  }
}

export interface QuantityChangeResult {
  /** Paystack link texted to the buyer for the difference (increase). */
  payment_link: string | null;
  /** Refund queued for the difference (decrease). */
  refund_code: string | null;
  new_total: string;
}

/**
 * Proposed: POST orders/{id}/change-quantity/ - keeps the locked tier price,
 * creates a payment for the extra units (texted to the buyer) or queues a
 * refund for fewer. Idempotent on the key so a double click can't bill twice.
 */
export async function changeOrderQuantity(
  id: string,
  quantity: number,
  idempotencyKey: string,
): Promise<ActionResult<QuantityChangeResult>> {
  try {
    const data = await rawServerCall<QuantityChangeResult>("staff", `/api/v1/orders/${id}/change-quantity/`, {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify({ quantity, notify_buyer: true }),
    });
    return { ok: true, data };
  } catch (error) {
    return fail(error);
  }
}

export interface StaffCancelInput {
  reason: string;
  /** Where the cash part goes: back to the payer, or into the buyer's wallet. */
  refundTo: "original" | "wallet";
  notifyBuyer: boolean;
}

/**
 * Proposed: POST orders/{id}/cancel/ - the staff twin of the customer cancel.
 * Same rules (only while the campaign is short of target and money is held),
 * plus a store-credit option and an audit trail with the staff actor.
 */
export async function staffCancelOrder(
  id: string,
  input: StaffCancelInput,
): Promise<ActionResult<{ refund_code: string | null }>> {
  try {
    const data = await rawServerCall<{ refund_code?: string | null }>("staff", `/api/v1/orders/${id}/cancel/`, {
      method: "POST",
      body: JSON.stringify({
        reason: input.reason,
        refund_to: input.refundTo,
        notify_buyer: input.notifyBuyer,
      }),
    });
    return { ok: true, data: { refund_code: data?.refund_code ?? null } };
  } catch (error) {
    return fail(error);
  }
}

export type MessageChannel = "whatsapp" | "sms" | "push" | "email";

/**
 * Proposed: POST engagement/customers/{id}/message/ - a one-off message from
 * staff, logged to the notification log and linked to the order.
 */
export async function messageBuyer(
  customerId: string,
  input: { channel: MessageChannel; body: string; orderId?: string },
): Promise<ActionResult<{ status: string }>> {
  try {
    const data = await rawServerCall<{ status?: string }>(
      "staff",
      `/api/v1/engagement/customers/${customerId}/message/`,
      {
        method: "POST",
        body: JSON.stringify({ channel: input.channel, body: input.body, order_id: input.orderId ?? null }),
      },
    );
    return { ok: true, data: { status: data?.status ?? "queued" } };
  } catch (error) {
    return fail(error);
  }
}
