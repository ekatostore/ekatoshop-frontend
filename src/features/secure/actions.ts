"use server";

import { toApiError } from "@/lib/api/errors";
import { publicApi, unwrap } from "@/lib/api/server";
import type { ActionError, ActionResult } from "@/features/auth/types";

/**
 * Consume a single-use payout-update token (public - the token in the URL is the
 * credential, no session). The customer submits a new Mobile Money number; the
 * backend validates the token, updates the number, and burns the token.
 */
export async function submitPayout(
  token: string,
  momoNumber: string,
): Promise<ActionResult<{ detail: string }>> {
  try {
    const api = await publicApi();
    const data = (await unwrap(
      api.POST("/api/v1/secure/payout/{token}/", {
        params: { path: { token } },
        body: { momo_number: momoNumber },
      }),
    )) as { detail?: string };
    return { ok: true, data: { detail: data.detail ?? "Your payout number has been updated." } };
  } catch (error) {
    const api = toApiError(error);
    const err: ActionError = { code: api.code, detail: api.detail };
    return { ok: false, error: err };
  }
}
