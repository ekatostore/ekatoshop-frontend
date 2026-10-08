"use server";

import { toApiError } from "@/lib/api/errors";
import { rawServerCall } from "@/lib/api/raw-server";
import { serverApi, unwrap } from "@/lib/api/server";
import type { ActionError, ActionResult } from "@/features/auth/types";

import type { Resolution } from "./types";
import { postRefundEvent } from "@/features/ops-support/actions";
import { refundEventText } from "@/features/ops-support/inbox";
import { momoProvider } from "@/features/shop/campaign-math";
import { getRefund } from "./queries";

/** All money actions are Owner/Finance (MONEY) - enforced by Django. */
function fail(error: unknown): { ok: false; error: ActionError } {
  const api = toApiError(error);
  return {
    ok: false,
    error: {
      code: api.code,
      detail: api.detail,
      fieldErrors: api.fieldErrors,
    },
  };
}

/** data = "awaiting_approval" when the amount needs a second person (two-person rule). */
export async function processRefund(refundId: string): Promise<ActionResult<"awaiting_approval" | undefined>> {
  try {
    const api = await serverApi("staff");
    const res = (await unwrap(
      api.POST("/api/v1/finance/refunds/{refund_id}/process/", { params: { path: { refund_id: refundId } } }),
    )) as { status?: string } | undefined;
    return { ok: true, data: res?.status === "awaiting_approval" ? "awaiting_approval" : undefined };
  } catch (error) {
    return fail(error);
  }
}

export interface RefundCheck {
  status: string;
  parts: { part: string; paystack: string }[];
}

/** A refund stuck in "processing" (missed Paystack webhook): ask Paystack and apply its answer. */
export async function checkRefundWithPaystack(refundId: string): Promise<ActionResult<RefundCheck>> {
  try {
    const res = await rawServerCall<RefundCheck>("staff", `/api/v1/finance/refunds/${encodeURIComponent(refundId)}/check-status/`, {
      method: "POST",
    });
    return { ok: true, data: res };
  } catch (error) {
    return fail(error);
  }
}

/**
 * Process a hand-picked set of queued refunds one by one (there is no batch
 * endpoint that takes ids). Failures don't stop the rest; they're reported.
 */
export async function processRefunds(
  ids: string[],
): Promise<ActionResult<{ processed: number; failed: { id: string; detail: string }[] }>> {
  const failed: { id: string; detail: string }[] = [];
  let processed = 0;
  for (const id of ids) {
    const res = await processRefund(id);
    if (res.ok) processed += 1;
    else failed.push({ id, detail: res.error.detail });
  }
  return { ok: true, data: { processed, failed } };
}

/**
 * POST finance/refunds/run-batch/ - every queued refund. `notify_buyers`
 * (SMS refund_completed on each transfer.success) is a requested field.
 */
export async function runRefundBatch(
  notifyBuyers = true,
): Promise<ActionResult<{ count: number; total_amount: string }>> {
  try {
    const data = await rawServerCall<{ count: number; total_amount: string }>("staff", "/api/v1/finance/refunds/run-batch/", {
      method: "POST",
      body: JSON.stringify({ notify_buyers: notifyBuyers }),
    });
    return { ok: true, data: { count: data.count, total_amount: data.total_amount } };
  } catch (error) {
    return fail(error);
  }
}

/**
 * POST finance/refunds/{id}/resolve/. `note` (the support note the design
 * requires for a manual number) is a requested field; Owner approval of a
 * manual number is a requested backend rule.
 */
export async function resolveRefund(
  refundId: string,
  resolution: Resolution,
  newNumber: string,
  note = "",
): Promise<ActionResult<"awaiting_approval" | undefined>> {
  try {
    const api = await serverApi("staff");
    const res = (await unwrap(
      api.POST("/api/v1/finance/refunds/{refund_id}/resolve/", {
        params: { path: { refund_id: refundId } },
        body: { resolution, new_number: newNumber ?? "", note },
      }),
    )) as { status?: string } | undefined;
    // Waiting for a second approver: nothing has happened yet - don't tell the buyer it has.
    if (res?.status === "awaiting_approval") return { ok: true, data: "awaiting_approval" };
    // Tell the buyer in the refund's conversation (best effort; never fails the resolution).
    const refund = await getRefund(refundId).catch(() => null);
    await postRefundEvent(refundId, refundEventText(resolution, { amount: refund?.amount ?? null, newNumber: newNumber || null, provider: newNumber ? momoProvider(newNumber) : null }));
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

/** POST engagement/customers/{id}/payout-link/ - texts the buyer a secure link to change their payout number. */
export async function sendPayoutLink(customerId: string): Promise<ActionResult<{ expires_at: string }>> {
  try {
    const api = await serverApi("staff");
    const data = (await unwrap(
      api.POST("/api/v1/engagement/customers/{customer_id}/payout-link/", {
        params: { path: { customer_id: customerId } },
      }),
    )) as { expires_at?: string };
    return { ok: true, data: { expires_at: data.expires_at ?? "" } };
  } catch (error) {
    return fail(error);
  }
}

export interface RefundBuyer {
  customerId: string | null;
  name: string;
  phone: string | null;
  orderCode: string;
}

/**
 * Who a refund belongs to. Refunds don't carry the customer id or phone (gap),
 * so this reads the order (orders_customers:view).
 */
export async function getRefundBuyer(orderId: string): Promise<ActionResult<RefundBuyer>> {
  try {
    const api = await serverApi("staff");
    const order = (await unwrap(api.GET("/api/v1/orders/{id}/", { params: { path: { id: orderId } } }))) as {
      customer?: string;
      customer_name?: string;
      customer_phone?: string;
      code: string;
    };
    return {
      ok: true,
      data: {
        customerId: order.customer ?? null,
        name: order.customer_name ?? "Buyer",
        phone: order.customer_phone ?? null,
        orderCode: order.code,
      },
    };
  } catch (error) {
    return fail(error);
  }
}

export async function sweepToBank(amount: string, fee: string): Promise<ActionResult> {
  try {
    const api = await serverApi("staff");
    await unwrap(api.POST("/api/v1/finance/sweep/", { body: { amount, fee: fee || "8.00" } }));
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}
