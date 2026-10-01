import "server-only";

import { isApiError } from "@/lib/api/errors";
import { serverApi, unwrap } from "@/lib/api/server";
import type { Paginated } from "@/features/shop/types";

import type { CustomerOrder, OrderTracking } from "./types";

export async function fetchOrders(page = 1): Promise<Paginated<CustomerOrder>> {
  const api = await serverApi("customer");
  return (await unwrap(
    api.GET("/api/v1/shop/orders/", { params: { query: { page } } }),
  )) as Paginated<CustomerOrder>;
}

export async function fetchOrder(id: string): Promise<CustomerOrder | null> {
  try {
    const api = await serverApi("customer");
    return (await unwrap(
      api.GET("/api/v1/shop/orders/{id}/", { params: { path: { id } } }),
    )) as CustomerOrder;
  } catch (error) {
    if (isApiError(error) && error.status === 404) return null;
    throw error;
  }
}

/** Customer-safe shipment tracking. Null if the tracking call itself 404s. */
export async function fetchTracking(id: string): Promise<OrderTracking | null> {
  try {
    const api = await serverApi("customer");
    return (await unwrap(
      api.GET("/api/v1/shop/orders/{id}/tracking/", { params: { path: { id } } }),
    )) as OrderTracking;
  } catch (error) {
    if (isApiError(error) && error.status === 404) return null;
    throw error;
  }
}
