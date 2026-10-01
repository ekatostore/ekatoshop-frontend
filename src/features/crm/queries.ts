import "server-only";

import { isApiError } from "@/lib/api/errors";
import { serverApi, unwrap } from "@/lib/api/server";
import type { Paginated } from "@/features/shop/types";

import type { CustomerDetail, CustomerNote, CustomerQuery, CustomerRow } from "./types";

export async function listCustomers(query: CustomerQuery = {}): Promise<Paginated<CustomerRow>> {
  const api = await serverApi("staff");
  return (await unwrap(
    api.GET("/api/v1/engagement/customers/", { params: { query } }),
  )) as Paginated<CustomerRow>;
}

export async function getCustomer(id: string): Promise<CustomerDetail | null> {
  try {
    const api = await serverApi("staff");
    // The schema types this nested JSON loosely ({ [key]: unknown }); our type is the real shape.
    return (await unwrap(
      api.GET("/api/v1/engagement/customers/{id}/", { params: { path: { id } } }),
    )) as unknown as CustomerDetail;
  } catch (error) {
    if (isApiError(error) && error.status === 404) return null;
    throw error;
  }
}

export async function listNotes(customerId: string): Promise<CustomerNote[]> {
  const api = await serverApi("staff");
  const page = (await unwrap(
    api.GET("/api/v1/engagement/customer-notes/", { params: { query: { customer: customerId } } }),
  )) as Paginated<CustomerNote>;
  return page.results;
}

