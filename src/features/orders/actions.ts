"use server";

import { toApiError } from "@/lib/api/errors";
import { serverApi, unwrap } from "@/lib/api/server";
import type { ActionError, ActionResult } from "@/features/auth/types";

/** Self-cancel an order. Queues a refund and returns its code. */
export async function cancelOrder(
  orderId: string,
  reason: string,
  toWallet = false,
): Promise<ActionResult<{ detail: string; refund_code: string | null; undo_until?: string }>> {
  try {
    const api = await serverApi("customer");
    const data = await unwrap(
      api.POST("/api/v1/shop/orders/{order_id}/cancel/", {
        params: { path: { order_id: orderId } },
        body: cancelBody(reason, toWallet),
      }),
    );
    return { ok: true, data: data as { detail: string; refund_code: string } };
  } catch (error) {
    const api = toApiError(error);
    const err: ActionError = { code: api.code, detail: api.detail };
    return { ok: false, error: err };
  }
}

/** to_wallet isn't in the generated schema yet; built here so the request stays typed. */
function cancelBody(reason: string, toWallet: boolean): { reason: string } {
  const body = { reason, to_wallet: toWallet };
  return body;
}

/** Undo a cancellation within its window (nothing has happened yet). */
export async function undoCancel(orderId: string): Promise<ActionResult<{ detail: string }>> {
  try {
    const { rawServerCall } = await import("@/lib/api/raw-server");
    const data = await rawServerCall<{ detail: string }>("customer", `/api/v1/shop/orders/${encodeURIComponent(orderId)}/cancel/undo/`, { method: "POST" });
    return { ok: true, data };
  } catch (error) {
    const { toApiError } = await import("@/lib/api/errors");
    const e = toApiError(error);
    return { ok: false, error: { code: e.code, detail: e.detail, fieldErrors: e.fieldErrors, body: e.body } };
  }
}

