import "server-only";

import { isApiError } from "@/lib/api/errors";
import { serverApi, unwrap } from "@/lib/api/server";
import type { Paginated } from "@/features/shop/types";

import { isPoOverdue } from "./format";
import type { POListQuery, POStage, PurchaseOrder, Shipment, ShipmentListQuery } from "./types";

export async function listPurchaseOrders(query: POListQuery = {}): Promise<Paginated<PurchaseOrder>> {
  const api = await serverApi("staff");
  return (await unwrap(
    api.GET("/api/v1/fulfillment/purchase-orders/", { params: { query } }),
  )) as Paginated<PurchaseOrder>;
}

export async function getPurchaseOrder(id: string): Promise<PurchaseOrder | null> {
  try {
    const api = await serverApi("staff");
    return (await unwrap(
      api.GET("/api/v1/fulfillment/purchase-orders/{id}/", { params: { path: { id } } }),
    )) as PurchaseOrder;
  } catch (error) {
    if (isApiError(error) && error.status === 404) return null;
    throw error;
  }
}

export async function listShipments(query: ShipmentListQuery = {}): Promise<Paginated<Shipment>> {
  const api = await serverApi("staff");
  return (await unwrap(
    api.GET("/api/v1/fulfillment/shipments/", { params: { query } }),
  )) as Paginated<Shipment>;
}

export async function getShipment(id: string): Promise<Shipment | null> {
  try {
    const api = await serverApi("staff");
    return (await unwrap(
      api.GET("/api/v1/fulfillment/shipments/{id}/", { params: { path: { id } } }),
    )) as Shipment;
  } catch (error) {
    if (isApiError(error) && error.status === 404) return null;
    throw error;
  }
}

/* ───────── Board aggregates ───────── */


export interface PoCounts {
  open: number;
  awaitingDeposit: number;
  inProduction: number;
  overdue: number | null;
}

async function countStage(stage?: POStage): Promise<number> {
  const page = await listPurchaseOrders(stage ? { stage } : {});
  return page.count;
}

/**
 * The four PO cards. Counts per stage are one `count` call each; "overdue vs
 * lead time" needs the open POs themselves (up to 4 pages) until the API
 * offers an `overdue` filter.
 */
export async function getPoCounts(now: Date = new Date()): Promise<PoCounts> {
  const [all, received, issued, sent, confirmed, production] = await Promise.all([
    countStage(),
    countStage("received"),
    countStage("issued"),
    countStage("deposit_sent"),
    countStage("deposit_confirmed"),
    countStage("in_production"),
  ]);
  let overdue: number | null = null;
  try {
    let found = 0;
    let complete = false;
    for (let page = 1; page <= 4; page += 1) {
      const data = await listPurchaseOrders({ page });
      found += data.results.filter((po) => isPoOverdue(po, now)).length;
      if (!data.next) {
        complete = true;
        break;
      }
    }
    // Past 100 POs the count would be partial - show "-" rather than a wrong number.
    overdue = complete ? found : null;
  } catch {
    overdue = null;
  }
  return {
    open: all - received,
    awaitingDeposit: issued + sent,
    inProduction: confirmed + production,
    overdue,
  };
}
