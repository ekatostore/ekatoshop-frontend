import "server-only";

import { serverApi, unwrap } from "@/lib/api/server";
import type { NotificationLog } from "@/features/messaging/types";
import { listRefunds } from "@/features/ops-money/queries";
import type { Refund } from "@/features/ops-money/types";
import { listAdminOrders } from "@/features/ops-orders/queries";
import type { AdminOrder } from "@/features/ops-orders/types";
import type { Paginated } from "@/features/shop/types";

import type { CustomerDetail } from "./types";

/* Customer profile reads that span orders, refunds and messaging. Kept apart
 * from ./queries because ops-orders/queries imports that file. */

/**
 * A customer's orders. The orders API has no `customer` filter yet (gap), so
 * this searches by their phone and keeps rows that belong to them (up to 4
 * pages). `complete` is false if there may be more.
 */
export async function listCustomerOrders(customer: Pick<CustomerDetail, "id" | "phone">): Promise<{ rows: AdminOrder[]; complete: boolean }> {
  const rows: AdminOrder[] = [];
  const digits = customer.phone.replace(/\D/g, "");
  const local = digits.startsWith("233") ? `0${digits.slice(3)}` : digits;
  for (let page = 1; page <= 4; page += 1) {
    const data = await listAdminOrders({ page, search: local });
    rows.push(...data.results.filter((o) => o.customer === customer.id));
    if (!data.next) return { rows, complete: true };
  }
  return { rows, complete: false };
}

/** Refunds for the given orders (GET finance/refunds/?order=), newest first. */
export async function listCustomerRefunds(orders: AdminOrder[]): Promise<Refund[]> {
  const candidates = orders.filter((o) => o.refund_id || o.escrow_state === "refunded" || o.status === "cancelled").slice(0, 15);
  const pages = await Promise.all(candidates.map((o) => listRefunds({ order: o.id }).then((d) => d.results).catch(() => [] as Refund[])));
  return pages.flat().sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/** Messages sent to this customer (GET notifications/log/?recipient=). */
export async function listCustomerMessages(customerId: string): Promise<NotificationLog[]> {
  const api = await serverApi("staff");
  const page = (await unwrap(
    api.GET("/api/v1/notifications/log/", { params: { query: { recipient: customerId } } }),
  )) as Paginated<NotificationLog>;
  return page.results;
}
