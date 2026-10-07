"use server";

import { revalidatePath } from "next/cache";

import type { ActionError, ActionResult } from "@/features/auth/types";
import { toApiError } from "@/lib/api/errors";
import { rawServerCall, rawServerJson } from "@/lib/api/raw-server";

export interface MoneyApproval {
  id: string;
  kind: "manual_payment" | "refund" | "store_credit";
  kind_label: string;
  target_id: string;
  target_ref: string;
  amount: string;
  status: "pending" | "approved" | "rejected";
  note: string;
  requested_by: { id: string; name: string };
  decided_by: { id: string; name: string } | null;
  created_at: string;
  decided_at: string | null;
}

export async function listApprovals(status = "pending"): Promise<MoneyApproval[]> {
  return rawServerJson<MoneyApproval[]>("staff", `/api/v1/finance/approvals/?status=${encodeURIComponent(status)}`);
}

function fail(error: unknown): { ok: false; error: ActionError } {
  const e = toApiError(error);
  return { ok: false, error: { code: e.code, detail: e.detail, fieldErrors: e.fieldErrors, body: e.body } };
}

/** Second approval: a different person from the requester; approving runs the action. */
export async function decideApproval(id: string, approve: boolean, note = ""): Promise<ActionResult<MoneyApproval>> {
  try {
    const data = await rawServerCall<MoneyApproval>("staff", `/api/v1/finance/approvals/${encodeURIComponent(id)}/${approve ? "approve" : "reject"}/`, {
      method: "POST",
      body: JSON.stringify({ note }),
    });
    revalidatePath("/ops/money/approvals");
    revalidatePath("/ops/money");
    return { ok: true, data };
  } catch (error) {
    return fail(error);
  }
}
