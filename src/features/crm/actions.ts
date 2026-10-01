"use server";

import { toApiError } from "@/lib/api/errors";
import { rawServerCall } from "@/lib/api/raw-server";
import { serverApi, unwrap } from "@/lib/api/server";
import type { ActionError, ActionResult } from "@/features/auth/types";

/** CRM actions - orders_customers EDIT (suspend/unsuspend/payout-link/notes). */
function fail(error: unknown): { ok: false; error: ActionError } {
  const api = toApiError(error);
  return { ok: false, error: { code: api.code, detail: api.detail, fieldErrors: api.fieldErrors } };
}

export async function setSuspended(id: string, suspended: boolean): Promise<ActionResult> {
  try {
    const api = await serverApi("staff");
    const path = suspended
      ? "/api/v1/engagement/customers/{id}/suspend/"
      : "/api/v1/engagement/customers/{id}/unsuspend/";
    await unwrap(api.POST(path, { params: { path: { id } } }));
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

export async function sendPayoutLink(
  customerId: string,
): Promise<ActionResult<{ detail: string; expires_at: string }>> {
  try {
    const api = await serverApi("staff");
    const data = (await unwrap(
      api.POST("/api/v1/engagement/customers/{customer_id}/payout-link/", {
        params: { path: { customer_id: customerId } },
      }),
    )) as { detail: string; expires_at: string };
    return { ok: true, data };
  } catch (error) {
    return fail(error);
  }
}

export async function addNote(customer: string, body: string): Promise<ActionResult> {
  try {
    const api = await serverApi("staff");
    await unwrap(api.POST("/api/v1/engagement/customer-notes/", { body: { customer, body } }));
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

function missingOr(error: unknown): { ok: false; error: ActionError } {
  const api = toApiError(error);
  const missing = api.status === 404 || api.status === 405;
  return {
    ok: false,
    error: {
      code: missing ? "not_available" : api.code,
      detail: missing ? "This action needs a backend endpoint that isn't live yet." : api.detail,
      fieldErrors: api.fieldErrors,
    },
  };
}

export interface ContactPatch {
  email?: string;
  preferred_channel?: string;
  language?: string;
}

/** Proposed: PATCH engagement/customers/{id}/ - staff edit of contact preferences (the endpoint is read-only today). */
export async function updateCustomerContact(id: string, patch: ContactPatch): Promise<ActionResult> {
  try {
    await rawServerCall("staff", `/api/v1/engagement/customers/${id}/`, { method: "PATCH", body: JSON.stringify(patch) });
    return { ok: true, data: undefined };
  } catch (error) {
    return missingOr(error);
  }
}

export type StaffPayment =
  | { method: "momo"; reference: string }
  | { method: "cash"; received_by: string }
  | { method: "payment_link" };

export interface StaffOrderInput {
  campaign: string;
  quantity: number;
  payment: StaffPayment;
  /** Address id (when the API exposes customer addresses). */
  address?: string | null;
}

/**
 * Proposed: POST ops/customers/{id}/orders/ - place an order for a WhatsApp or
 * walk-in buyer. MoMo/cash record the payment as already collected (held in
 * escrow like a checkout payment); `payment_link` leaves the order unconfirmed
 * and texts the buyer a Paystack link.
 */
export async function createOrderForCustomer(
  customerId: string,
  input: StaffOrderInput,
): Promise<ActionResult<{ id: string; code: string }>> {
  try {
    const data = await rawServerCall<{ id: string; code?: string }>("staff", `/api/v1/ops/customers/${customerId}/orders/`, {
      method: "POST",
      body: JSON.stringify(input),
    });
    return { ok: true, data: { id: data.id, code: data.code ?? "" } };
  } catch (error) {
    return missingOr(error);
  }
}
