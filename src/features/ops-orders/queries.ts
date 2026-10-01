import "server-only";

import { getCustomer } from "@/features/crm/queries";
import type { CustomerDetail } from "@/features/crm/types";
import { getCampaign } from "@/features/ops-campaigns/queries";
import type { CampaignAdmin } from "@/features/ops-campaigns/types";
import { isApiError } from "@/lib/api/errors";
import type { operations } from "@/lib/api/schema";
import { serverApi, unwrap } from "@/lib/api/server";
import type { Paginated } from "@/features/shop/types";

import type { AdminOrder, AdminOrderQuery, OperationsSummary } from "./types";

type OrdersListQuery = NonNullable<operations["orders_list"]["parameters"]["query"]>;

/**
 * GET orders/. The requested-but-unsupported filters on `AdminOrderQuery`
 * (created_after, region, customer, chosen_tier, payment_status, refund_open)
 * go out on the query string too; Django ignores unknown params, so they start
 * working the day the backend adds them (see the API gap list).
 */
export async function listAdminOrders(query: AdminOrderQuery = {}): Promise<Paginated<AdminOrder>> {
  const api = await serverApi("staff");
  return (await unwrap(
    api.GET("/api/v1/orders/", { params: { query: query as OrdersListQuery } }),
  )) as Paginated<AdminOrder>;
}

export async function getAdminOrder(id: string): Promise<AdminOrder | null> {
  try {
    const api = await serverApi("staff");
    return (await unwrap(api.GET("/api/v1/orders/{id}/", { params: { path: { id } } }))) as AdminOrder;
  } catch (error) {
    if (isApiError(error) && error.status === 404) return null;
    throw error;
  }
}

/**
 * Status counts for the master list tabs (GET platform/analytics/operations/,
 * orders_customers:view). Null when it fails - the tabs then show no counts.
 */
export async function getOperationsSummary(): Promise<OperationsSummary | null> {
  try {
    const api = await serverApi("staff");
    return (await unwrap(api.GET("/api/v1/platform/analytics/operations/"))) as OperationsSummary;
  } catch {
    return null;
  }
}

export interface OrderContext {
  campaign: CampaignAdmin | null;
  customer: CustomerDetail | null;
}

/**
 * Everything the order detail's side cards need beyond the order itself:
 * the campaign (product, tiers, progress, deadline - campaigns:view) and the customer
 * (order count - orders_customers:view). Each part fails soft to null so a
 * missing permission hides a card instead of breaking the page.
 */
export async function getOrderContext(order: AdminOrder): Promise<OrderContext> {
  const [campaign, customer] = await Promise.all([
    getCampaign(order.campaign).catch(() => null),
    order.customer ? getCustomer(order.customer).catch(() => null) : Promise.resolve(null),
  ]);
  return { campaign, customer };
}
