"use server";

import { revalidatePath } from "next/cache";

import type { ActionError, ActionResult } from "@/features/auth/types";
import { toApiError } from "@/lib/api/errors";
import { rawServerCall } from "@/lib/api/raw-server";

export async function handOverOrder(id: string, code: string): Promise<ActionResult> {
  try {
    await rawServerCall("staff", `/api/v1/orders/${encodeURIComponent(id)}/hand-over/`, { method: "POST", body: JSON.stringify({ code }) });
    revalidatePath(`/ops/orders/${id}`);
    return { ok: true, data: undefined };
  } catch (error) {
    const e = toApiError(error);
    const err: ActionError = { code: e.code, detail: e.detail, fieldErrors: e.fieldErrors, body: e.body };
    return { ok: false, error: err };
  }
}
