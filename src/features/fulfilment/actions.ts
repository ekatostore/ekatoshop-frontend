"use server";

import { toApiError } from "@/lib/api/errors";
import { rawServerCall } from "@/lib/api/raw-server";
import { serverApi, unwrap } from "@/lib/api/server";
import type { ActionError, ActionResult } from "@/features/auth/types";

import type { TrackingRow } from "./tracking-csv";
import type { POStage, ShipmentStage, ShipMode, SupplierPaymentKind, SupplierPaymentMethod } from "./types";

/**
 * Fulfilment actions. Two guards apply, both enforced by Django:
 *  - MONEY (Owner/Finance): issue a PO, record a supplier payment.
 *  - shipments create/edit: create a shipment, advance stages, receive, flag,
 *    book last-mile.
 * The UI mirrors these; these calls just carry the request.
 */

function fail(error: unknown): { ok: false; error: ActionError } {
  const api = toApiError(error);
  return { ok: false, error: { code: api.code, detail: api.detail, fieldErrors: api.fieldErrors } };
}

// --- Purchase orders ---------------------------------------------------------

/**
 * POST fulfillment/purchase-orders/issue/ - releases escrow and issues the PO.
 * `notify_buyers` (send moq_reached_v2 by SMS + push) is a requested field the
 * API ignores until it supports it.
 */
export async function issuePO(
  campaignId: string,
  allowBelowMoq: boolean,
  notifyBuyers = false,
): Promise<ActionResult<{ id: string; code: string }>> {
  try {
    const api = await serverApi("staff");
    const extra = { notify_buyers: notifyBuyers };
    const data = (await unwrap(
      api.POST("/api/v1/fulfillment/purchase-orders/issue/", {
        body: { campaign_id: campaignId, allow_below_moq: allowBelowMoq, ...extra },
      }),
    )) as { id: string; code?: string };
    return { ok: true, data: { id: data.id, code: data.code ?? "" } };
  } catch (error) {
    return fail(error);
  }
}

export interface SupplierPaymentInput {
  kind: SupplierPaymentKind;
  /** GHS charged to our account. */
  amount: string;
  bank_ref?: string;
  wire_confirmation_url?: string;
  /** CNY actually wired. */
  amount_cny?: string;
  method?: SupplierPaymentMethod;
}

export async function recordSupplierPayment(
  poId: string,
  input: SupplierPaymentInput,
): Promise<ActionResult<{ po_stage: string }>> {
  const extra = input.amount_cny ? { amount_cny: input.amount_cny } : {};
  try {
    const api = await serverApi("staff");
    const data = (await unwrap(
      api.POST("/api/v1/fulfillment/purchase-orders/{po_id}/pay/", {
        params: { path: { po_id: poId } },
        body: {
          kind: input.kind,
          amount: input.amount,
          bank_ref: input.bank_ref ?? "",
          wire_confirmation_url: input.wire_confirmation_url ?? "",
          method: input.method ?? "",
          ...extra,
        },
      }),
    )) as { po_stage: string };
    return { ok: true, data: { po_stage: data.po_stage } };
  } catch (error) {
    return fail(error);
  }
}

export async function advancePOStage(poId: string, toStage: POStage): Promise<ActionResult> {
  try {
    const api = await serverApi("staff");
    await unwrap(
      api.POST("/api/v1/fulfillment/purchase-orders/{po_id}/advance-stage/", {
        params: { path: { po_id: poId } },
        body: { to_stage: toStage },
      }),
    );
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

// --- Shipments ---------------------------------------------------------------

export interface CreateShipmentInput {
  mode: ShipMode;
  po_ids: string[];
  route_origin?: string;
  route_destination?: string;
  code?: string;
  eta?: string | null;
  /** Receiving warehouse, e.g. "Spintex". */
  warehouse_location?: string;
}

export async function createShipment(
  input: CreateShipmentInput,
): Promise<ActionResult<{ id: string }>> {
  try {
    const api = await serverApi("staff");
    const data = (await unwrap(
      api.POST("/api/v1/fulfillment/shipments/", {
        body: {
          mode: input.mode,
          po_ids: input.po_ids,
          route_origin: input.route_origin ?? "",
          route_destination: input.route_destination ?? "",
          code: input.code ?? "",
          warehouse_location: input.warehouse_location ?? "",
          ...(input.eta ? { eta: input.eta } : {}),
        },
      }),
    )) as { id: string };
    return { ok: true, data: { id: data.id } };
  } catch (error) {
    return fail(error);
  }
}

export async function advanceShipmentStage(
  id: string,
  toStage: ShipmentStage,
  stageDate: string | null,
  newEta: string,
  note: string,
  /** Send the shipment's current value so advancing a stage doesn't clear it. */
  warehouseLocation = "",
): Promise<ActionResult> {
  try {
    const api = await serverApi("staff");
    await unwrap(
      api.POST("/api/v1/fulfillment/shipments/{shipment_id}/advance-stage/", {
        params: { path: { shipment_id: id } },
        body: {
          to_stage: toStage,
          stage_date: stageDate,
          new_eta: newEta ?? "",
          note: note ?? "",
          warehouse_location: warehouseLocation,
        },
      }),
    );
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

export async function flagException(
  id: string,
  flagged: boolean,
  note: string,
): Promise<ActionResult> {
  try {
    const api = await serverApi("staff");
    await unwrap(
      api.POST("/api/v1/fulfillment/shipments/{shipment_id}/exception/", {
        params: { path: { shipment_id: id } },
        body: { flagged, note: note ?? "" },
      }),
    );
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

export interface LastMileInput {
  courier: string;
  window?: string;
  photo_proof_required?: boolean;
  /** Book for one order only. */
  order_id?: string | null;
  /** ISO start/end of the pickup slot. */
  pickup_window?: string;
  quoted_cost?: string;
  notify_buyers?: boolean;
  order_ids?: string[];
}

export async function bookLastMile(id: string, input: LastMileInput): Promise<ActionResult> {
  const extra = {
    ...(input.quoted_cost ? { quoted_cost: input.quoted_cost } : {}),
    ...(input.order_ids?.length ? { order_ids: input.order_ids } : {}),
  };
  try {
    const api = await serverApi("staff");
    await unwrap(
      api.POST("/api/v1/fulfillment/shipments/{shipment_id}/last-mile/", {
        params: { path: { shipment_id: id } },
        body: {
          courier: input.courier,
          window: input.window ?? "",
          photo_proof_required: Boolean(input.photo_proof_required),
          pickup_window: input.pickup_window ?? "",
          notify_buyers: input.notify_buyers ?? false,
          ...(input.order_id ? { order_id: input.order_id } : {}),
          ...extra,
        },
      }),
    );
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

export async function receiveLine(
  lineId: string,
  unitsReceived: number,
  note: string,
): Promise<ActionResult<{ discrepancy_note: string }>> {
  try {
    const api = await serverApi("staff");
    const data = (await unwrap(
      api.POST("/api/v1/fulfillment/shipment-lines/{line_id}/receive/", {
        params: { path: { line_id: lineId } },
        body: { units_received: unitsReceived, note: note ?? "" },
      }),
    )) as { discrepancy_note: string };
    return { ok: true, data: { discrepancy_note: data.discrepancy_note } };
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

export interface ManualPoInput {
  supplier: string;
  /** Optional campaign; null = restock. */
  campaign: string | null;
  lines: { product: string; quantity: number; unit_cost_cny: string }[];
  payment_terms: string;
  required_ship_date: string | null;
}

/**
 * Proposed: POST fulfillment/purchase-orders/ - a PO that isn't the MOQ
 * release (restock, or a top-up linked to a campaign). No escrow moves.
 */
export async function createManualPo(input: ManualPoInput): Promise<ActionResult<{ id: string; code: string }>> {
  try {
    const data = await rawServerCall<{ id: string; code?: string }>("staff", "/api/v1/fulfillment/purchase-orders/", {
      method: "POST",
      body: JSON.stringify(input),
    });
    return { ok: true, data: { id: data.id, code: data.code ?? "" } };
  } catch (error) {
    return missingOr(error);
  }
}

/** Proposed: POST fulfillment/purchase-orders/{id}/send/ - emails the PO PDF to the supplier contact. */
export async function sendPoToSupplier(poId: string): Promise<ActionResult<{ sent_to: string }>> {
  try {
    const data = await rawServerCall<{ sent_to?: string }>("staff", `/api/v1/fulfillment/purchase-orders/${poId}/send/`, {
      method: "POST",
    });
    return { ok: true, data: { sent_to: data?.sent_to ?? "" } };
  } catch (error) {
    return missingOr(error);
  }
}


/**
 * Import a tracking CSV. Proposed bulk endpoint first
 * (POST fulfillment/shipments/import-tracking/); until it exists each row is
 * applied with the documented advance-stage call, after finding the
 * shipment by its code. Forward-only rules still apply per row.
 */
export async function importTracking(
  rows: TrackingRow[],
): Promise<ActionResult<{ applied: number; failed: { code: string; detail: string }[] }>> {
  try {
    const data = await rawServerCall<{ applied: number; failed: { code: string; detail: string }[] }>(
      "staff",
      "/api/v1/fulfillment/shipments/import-tracking/",
      { method: "POST", body: JSON.stringify({ rows }) },
    );
    return { ok: true, data };
  } catch (error) {
    const api = toApiError(error);
    if (api.status !== 404 && api.status !== 405) return missingOr(error);
  }

  const failed: { code: string; detail: string }[] = [];
  let applied = 0;
  const api = await serverApi("staff");
  for (const row of rows) {
    try {
      const page = (await unwrap(
        api.GET("/api/v1/fulfillment/shipments/", { params: { query: { search: row.code } } }),
      )) as { results: { id: string; code: string }[] };
      const match = page.results.find((s) => s.code.toLowerCase() === row.code.toLowerCase());
      if (!match) {
        failed.push({ code: row.code, detail: "No shipment with this code." });
        continue;
      }
      const res = await advanceShipmentStage(match.id, row.stage, row.stage_date || null, row.new_eta ?? "", row.note ?? "");
      if (res.ok) applied += 1;
      else failed.push({ code: row.code, detail: res.error.detail });
    } catch (error) {
      failed.push({ code: row.code, detail: toApiError(error).detail });
    }
  }
  return { ok: true, data: { applied, failed } };
}
