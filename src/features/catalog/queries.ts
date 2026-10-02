import "server-only";

import { isApiError } from "@/lib/api/errors";
import { serverApi, unwrap } from "@/lib/api/server";
import type { Paginated } from "@/features/shop/types";

import type { Category, DutyClass, FxRate, Product, Supplier } from "./types";

interface ListQuery {
  page?: number;
  search?: string;
  category?: string;
  default_supplier?: string;
  is_active?: boolean;
  /** Suppliers: also list removed ones (the backend leaves them out by default). */
  include_removed?: boolean;
  ordering?: string;
}

export async function listProducts(query: ListQuery = {}): Promise<Paginated<Product>> {
  const api = await serverApi("staff");
  return (await unwrap(api.GET("/api/v1/catalog/products/", { params: { query } }))) as Paginated<Product>;
}

export async function getProduct(id: string): Promise<Product | null> {
  try {
    const api = await serverApi("staff");
    return (await unwrap(api.GET("/api/v1/catalog/products/{id}/", { params: { path: { id } } }))) as Product;
  } catch (error) {
    if (isApiError(error) && error.status === 404) return null;
    throw error;
  }
}

export async function listSuppliers(query: ListQuery = {}): Promise<Paginated<Supplier>> {
  const api = await serverApi("staff");
  return (await unwrap(api.GET("/api/v1/catalog/suppliers/", { params: { query } }))) as Paginated<Supplier>;
}

export async function getSupplier(id: string): Promise<Supplier | null> {
  try {
    const api = await serverApi("staff");
    return (await unwrap(api.GET("/api/v1/catalog/suppliers/{id}/", { params: { path: { id } } }))) as Supplier;
  } catch (error) {
    if (isApiError(error) && error.status === 404) return null;
    throw error;
  }
}

export async function listCategories(query: ListQuery = {}): Promise<Paginated<Category>> {
  const api = await serverApi("staff");
  return (await unwrap(api.GET("/api/v1/catalog/categories/", { params: { query } }))) as Paginated<Category>;
}

export async function listDutyClasses(query: ListQuery = {}): Promise<Paginated<DutyClass>> {
  const api = await serverApi("staff");
  return (await unwrap(api.GET("/api/v1/catalog/duty-classes/", { params: { query } }))) as Paginated<DutyClass>;
}

export async function listFxRates(query: ListQuery = {}): Promise<Paginated<FxRate>> {
  const api = await serverApi("staff");
  return (await unwrap(api.GET("/api/v1/campaigns/fx-rates/", { params: { query } }))) as Paginated<FxRate>;
}

/** Every row of a paginated list, up to `maxPages` pages (25 each). */
async function all<T>(fetchPage: (page: number) => Promise<Paginated<T>>, maxPages = 8): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 1; page <= maxPages; page += 1) {
    const data = await fetchPage(page);
    rows.push(...data.results);
    if (!data.next) break;
  }
  return rows;
}

/** Categories, suppliers and duty classes for pickers and name lookups. */
export async function getCatalogLookups(): Promise<{ categories: Category[]; suppliers: Supplier[]; duty: DutyClass[] }> {
  const [categories, suppliers, duty] = await Promise.all([
    all((page) => listCategories({ page, ordering: "sort_order" })),
    // Removed suppliers too: the Suppliers tab offers "Show removed"; every picker filters them out.
    all((page) => listSuppliers({ page, include_removed: true })),
    all((page) => listDutyClasses({ page }), 2).catch(() => [] as DutyClass[]),
  ]);
  return { categories, suppliers, duty };
}
