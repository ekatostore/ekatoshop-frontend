"use server";

import type { ActionError, ActionResult } from "@/features/auth/types";
import { toApiError } from "@/lib/api/errors";
import { rawServerCall } from "@/lib/api/raw-server";

function fail(error: unknown): { ok: false; error: ActionError } {
  const e = toApiError(error);
  return { ok: false, error: { code: e.code, detail: e.detail, fieldErrors: e.fieldErrors, body: e.body } };
}

async function post<T>(path: string, body?: unknown): Promise<ActionResult<T>> {
  try {
    const data = await rawServerCall<T>("customer", path, { method: "POST", body: body ? JSON.stringify(body) : undefined });
    return { ok: true, data };
  } catch (error) {
    return fail(error);
  }
}

/** Checkout on a new device: text a code / confirm it. */
export async function startStepUp() {
  return post<{ masked_phone: string }>("/api/v1/shop/security/step-up/start/");
}
export async function confirmStepUp(code: string) {
  return post<{ confirmed: boolean }>("/api/v1/shop/security/step-up/confirm/", { code });
}

/** Delete my account: checks (409 lists what's still open), then a code. */
export async function startDeleteAccount() {
  return post<{ masked_phone: string }>("/api/v1/shop/account/delete/start/");
}
export async function confirmDeleteAccount(code: string) {
  return post<{ deleted: boolean }>("/api/v1/shop/account/delete/confirm/", { code });
}
