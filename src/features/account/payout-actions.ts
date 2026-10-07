"use server";

import { revalidatePath } from "next/cache";

import type { ActionError, ActionResult } from "@/features/auth/types";
import { toApiError } from "@/lib/api/errors";
import { rawServerCall, rawServerJson } from "@/lib/api/raw-server";

export interface PayoutState {
  masked: string | null;
  hold_until: string | null;
  needs_review: boolean;
  frozen: boolean;
  wallets: { id: string; masked: string; provider: string; current: boolean }[];
}

export async function getPayoutState(): Promise<PayoutState> {
  return rawServerJson<PayoutState>("customer", "/api/v1/shop/payout-number/");
}

function fail(error: unknown): { ok: false; error: ActionError } {
  const e = toApiError(error);
  return { ok: false, error: { code: e.code, detail: e.detail, fieldErrors: e.fieldErrors, body: e.body } };
}

/** Step 1: text a code to the account's own phone. */
export async function startPayoutChange(walletId: string): Promise<ActionResult<{ masked_phone: string }>> {
  try {
    const data = await rawServerCall<{ masked_phone: string }>("customer", "/api/v1/shop/payout-number/start/", {
      method: "POST",
      body: JSON.stringify({ wallet_id: walletId }),
    });
    return { ok: true, data };
  } catch (error) {
    return fail(error);
  }
}

/** Step 2: confirm with the code - the number is then held 48 hours. */
export async function confirmPayoutChange(walletId: string, code: string): Promise<ActionResult<{ hold_until: string | null; needs_review: boolean }>> {
  try {
    const data = await rawServerCall<{ hold_until: string | null; needs_review: boolean }>("customer", "/api/v1/shop/payout-number/confirm/", {
      method: "POST",
      body: JSON.stringify({ wallet_id: walletId, code }),
    });
    revalidatePath("/account");
    return { ok: true, data };
  } catch (error) {
    return fail(error);
  }
}
