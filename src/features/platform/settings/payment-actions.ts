"use server";

import { toApiError } from "@/lib/api/errors";
import { rawServerCall } from "@/lib/api/raw-server";
import type { ActionError, ActionResult } from "@/features/auth/types";

function missingOr(error: unknown): { ok: false; error: ActionError } {
  const api = toApiError(error);
  const missing = api.status === 404 || api.status === 405;
  return {
    ok: false,
    error: {
      code: missing ? "not_available" : api.code,
      detail: missing ? "Payment methods need a backend endpoint that isn't live yet." : api.detail,
      fieldErrors: api.fieldErrors,
    },
  };
}

export interface PaymentMethodInput {
  provider: string;
  merchant_id: string;
  fee: string;
  settlement: string;
  currency: string;
  /** Write-only; the backend stores it encrypted and returns only the last four. */
  api_key: string;
  enabled: boolean;
  allow_refunds: boolean;
}

/** Proposed: POST finance/payment-methods/ (money guard + settings_admin). */
export async function createPaymentMethod(input: PaymentMethodInput): Promise<ActionResult<{ id: string }>> {
  try {
    const data = await rawServerCall<{ id: string }>("staff", "/api/v1/finance/payment-methods/", {
      method: "POST",
      body: JSON.stringify(input),
    });
    return { ok: true, data: { id: data.id } };
  } catch (error) {
    return missingOr(error);
  }
}

/**
 * Proposed: POST finance/payment-methods/test-charge/ - charges ₵1 with the
 * given credentials (to the signed-in staff member's phone/card) and refunds
 * it, so a method is proven before buyers see it.
 */
export async function testPaymentCharge(
  input: Pick<PaymentMethodInput, "provider" | "merchant_id" | "api_key" | "currency">,
): Promise<ActionResult<{ reference: string }>> {
  try {
    const data = await rawServerCall<{ reference?: string }>("staff", "/api/v1/finance/payment-methods/test-charge/", {
      method: "POST",
      body: JSON.stringify({ ...input, amount: "1.00" }),
    });
    return { ok: true, data: { reference: data?.reference ?? "" } };
  } catch (error) {
    return missingOr(error);
  }
}
