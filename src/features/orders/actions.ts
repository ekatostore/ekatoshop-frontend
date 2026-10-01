"use server";

import { toApiError } from "@/lib/api/errors";
import { serverApi, unwrap } from "@/lib/api/server";
import type { ActionError, ActionResult } from "@/features/auth/types";

/** Self-cancel an order. Queues a refund and returns its code. */
export async function cancelOrder(
  orderId: string,
  reason: string,
): Promise<ActionResult<{ detail: string; refund_code: string }>> {
  try {
    const api = await serverApi("customer");
    const data = await unwrap(
      api.POST("/api/v1/shop/orders/{order_id}/cancel/", {
        params: { path: { order_id: orderId } },
        body: { reason },
      }),
    );
    return { ok: true, data: data as { detail: string; refund_code: string } };
  } catch (error) {
    const api = toApiError(error);
    const err: ActionError = { code: api.code, detail: api.detail };
    return { ok: false, error: err };
  }
}
