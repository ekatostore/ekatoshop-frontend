"use server";

import { toApiError } from "@/lib/api/errors";
import { serverApi, unwrap } from "@/lib/api/server";
import type { ActionError, ActionResult } from "@/features/auth/types";

import type { SupportThread } from "./types";

function fail(error: unknown): { ok: false; error: ActionError } {
  const api = toApiError(error);
  return { ok: false, error: { code: api.code, detail: api.detail, fieldErrors: api.fieldErrors } };
}

/**
 * Open a support thread with its first message in one call (H8). An open
 * thread about the same order and topic is reused, so a double-submit never
 * opens a duplicate.
 */
export async function createSupportThread(input: {
  subject: string;
  body: string;
  order?: string | null;
  topic?: "delivery" | "refund" | "address" | "damaged" | "payment" | "other";
}): Promise<ActionResult<{ id: string }>> {
  try {
    const api = await serverApi("customer");
    const thread = (await unwrap(
      api.POST("/api/v1/shop/support/", {
        body: {
          topic: input.topic ?? "other",
          subject: input.subject,
          body: input.body.trim(),
          ...(input.order ? { order: input.order } : {}),
        },
      }),
    )) as SupportThread;
    return { ok: true, data: { id: thread.id } };
  } catch (error) {
    return fail(error);
  }
}

export async function replySupport(id: string, body: string): Promise<ActionResult> {
  try {
    const api = await serverApi("customer");
    await unwrap(
      api.POST("/api/v1/shop/support/{id}/reply/", {
        params: { path: { id } },
        body: { body },
      }),
    );
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}
