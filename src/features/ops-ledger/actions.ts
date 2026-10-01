"use server";

import { toApiError } from "@/lib/api/errors";
import { rawServerCall } from "@/lib/api/raw-server";
import { serverApi, unwrap } from "@/lib/api/server";
import type { ActionError, ActionResult } from "@/features/auth/types";

import { isReconProvider, type StatementLine } from "./types";

/** Run a reconciliation against a provider statement (ledger_finance). */
export async function runReconciliation(
  statementDate: string,
  lines: StatementLine[],
  provider: string,
): Promise<ActionResult<{ id: string; matched: number; statement_lines: number }>> {
  try {
    const api = await serverApi("staff");
    const data = (await unwrap(
      api.POST("/api/v1/finance/reconciliations/", {
        body: { statement_date: statementDate, lines, provider: isReconProvider(provider) ? provider : "paystack" },
      }),
    )) as { id?: string; matched?: number; statement_lines?: number };
    return {
      ok: true,
      data: { id: data.id ?? "", matched: data.matched ?? 0, statement_lines: data.statement_lines ?? lines.length },
    };
  } catch (error) {
    const api = toApiError(error);
    const err: ActionError = { code: api.code, detail: api.detail, fieldErrors: api.fieldErrors };
    return { ok: false, error: err };
  }
}

export async function postFees(): Promise<ActionResult<{ posted: number; total: string }>> {
  try {
    const api = await serverApi("staff");
    const data = (await unwrap(api.POST("/api/v1/finance/fees/post/", {}))) as { posted?: number; total?: string };
    return { ok: true, data: { posted: data.posted ?? 0, total: data.total ?? "0" } };
  } catch (error) {
    const api = toApiError(error);
    return { ok: false, error: { code: api.code, detail: api.detail } };
  }
}

export interface SettlementInput {
  paystack_settlement_id: string;
  amount: string;
  fees_deducted?: string;
  destination?: string;
  status?: string;
  settled_at: string;
  note?: string;
}

export async function recordSettlement(input: SettlementInput): Promise<ActionResult> {
  try {
    const api = await serverApi("staff");
    await unwrap(api.POST("/api/v1/finance/settlements/", { body: input }));
    return { ok: true, data: undefined };
  } catch (error) {
    const api = toApiError(error);
    return { ok: false, error: { code: api.code, detail: api.detail, fieldErrors: api.fieldErrors } };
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

/** Proposed: POST finance/reconciliations/{id}/accept/ - confirms every matched line and closes the run. */
export async function acceptReconMatches(runId: string): Promise<ActionResult<{ accepted: number }>> {
  try {
    const data = await rawServerCall<{ accepted?: number }>("staff", `/api/v1/finance/reconciliations/${runId}/accept/`, {
      method: "POST",
    });
    return { ok: true, data: { accepted: data?.accepted ?? 0 } };
  } catch (error) {
    return missingOr(error);
  }
}

export type ReconResolution =
  | { action: "attach_order"; order_code: string; note?: string }
  | { action: "accept_provider_amount"; note: string }
  | { action: "flag"; note: string };

/**
 * Proposed: POST finance/reconciliation-lines/{id}/resolve/ - attach a
 * provider-only payment to an order (posts it and holds the money), accept
 * the provider's amount on a mismatch (posts an adjustment), or flag it.
 */
export async function resolveReconLine(lineId: string, resolution: ReconResolution): Promise<ActionResult> {
  try {
    await rawServerCall("staff", `/api/v1/finance/reconciliation-lines/${lineId}/resolve/`, {
      method: "POST",
      body: JSON.stringify(resolution),
    });
    return { ok: true, data: undefined };
  } catch (error) {
    return missingOr(error);
  }
}
