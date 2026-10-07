"use server";

import { revalidatePath } from "next/cache";

import type { ActionError, ActionResult } from "@/features/auth/types";
import { toApiError } from "@/lib/api/errors";
import { rawServerCall } from "@/lib/api/raw-server";

function fail(error: unknown): { ok: false; error: ActionError } {
  const e = toApiError(error);
  return { ok: false, error: { code: e.code, detail: e.detail, fieldErrors: e.fieldErrors, body: e.body } };
}

async function post(id: string, path: string): Promise<ActionResult> {
  try {
    await rawServerCall("staff", `/api/v1/engagement/customers/${encodeURIComponent(id)}/${path}/`, { method: "POST" });
    revalidatePath(`/ops/customers/${id}`);
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

/** Unfreeze payouts and wallet spending after checking with the customer. */
export async function unlockCustomer(id: string): Promise<ActionResult> {
  return post(id, "unlock");
}

/** Clear the name-mismatch review on a new payout number (the 48h hold still applies). */
export async function approvePayoutNumber(id: string): Promise<ActionResult> {
  return post(id, "approve-payout");
}
