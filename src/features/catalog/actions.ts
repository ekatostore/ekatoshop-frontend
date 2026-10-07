"use server";

import { toApiError } from "@/lib/api/errors";
import { serverApi, unwrap } from "@/lib/api/server";
import type { ActionError, ActionResult } from "@/features/auth/types";
import { noNulls } from "@/lib/api/body";
import { rawServerCall } from "@/lib/api/raw-server";
import type { components } from "@/lib/api/schema";

type CategoryBody = components["schemas"]["CategoryRequest"];

/**
 * Catalog CRUD. Products/suppliers/categories are the `campaigns` area; duty
 * classes and FX rates are `settings_admin`. Products and suppliers DELETE is a
 * soft delete (is_active=false) server-side; reactivate via update.
 */

function fail(error: unknown): { ok: false; error: ActionError } {
  const api = toApiError(error);
  return { ok: false, error: { code: api.code, detail: api.detail, fieldErrors: api.fieldErrors } };
}

async function ok<T>(promise: Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await promise };
  } catch (error) {
    return fail(error);
  }
}

// --- Products ----------------------------------------------------------------

export interface ProductInput {
  sku_code: string;
  title: string;
  category: string;
  default_supplier?: string | null;
  warranty_note?: string;
  specs?: Record<string, unknown>;
  is_active?: boolean;
  landed_cost_last?: string | null;
  /** Requested field (gap) - sent now, ignored until the backend adds it. */
  local_retail_ref?: string | null;
}

export async function createProduct(input: ProductInput): Promise<ActionResult<{ id: string }>> {
  return ok(
    (async () => {
      const api = await serverApi("staff");
      const data = (await unwrap(api.POST("/api/v1/catalog/products/", { body: noNulls({ ...input, is_active: input.is_active ?? true, specs: input.specs ?? {} }) }))) as { id: string };
      return { id: data.id };
    })(),
  );
}

export async function updateProduct(
  id: string,
  patch: Partial<ProductInput>,
): Promise<ActionResult<{ id: string }>> {
  return ok(
    (async () => {
      const api = await serverApi("staff");
      const data = (await unwrap(
        api.PATCH("/api/v1/catalog/products/{id}/", { params: { path: { id } }, body: noNulls(patch) }),
      )) as { id: string };
      return { id: data.id };
    })(),
  );
}

export async function deleteProduct(id: string): Promise<ActionResult> {
  return ok(
    (async () => {
      const api = await serverApi("staff");
      await unwrap(api.DELETE("/api/v1/catalog/products/{id}/", { params: { path: { id } } }));
      return undefined;
    })(),
  );
}

export async function addProductMedia(
  product: string,
  url: string,
  kind: "image" | "doc",
  sortOrder: number,
): Promise<ActionResult> {
  return ok(
    (async () => {
      const api = await serverApi("staff");
      await unwrap(
        api.POST("/api/v1/catalog/product-media/", {
          body: { product, url, kind, sort_order: sortOrder },
        }),
      );
      return undefined;
    })(),
  );
}

export async function deleteProductMedia(id: string): Promise<ActionResult> {
  return ok(
    (async () => {
      const api = await serverApi("staff");
      await unwrap(api.DELETE("/api/v1/catalog/product-media/{id}/", { params: { path: { id } } }));
      return undefined;
    })(),
  );
}

// --- Suppliers ---------------------------------------------------------------

export interface SupplierInput {
  company_name: string;
  country?: string;
  city?: string;
  contact_person?: string;
  whatsapp_phone?: string;
  email?: string;
  min_order_qty?: number | null;
  lead_time_min?: number | null;
  lead_time_max?: number | null;
  incoterm?: string;
  payment_terms?: string;
  is_active?: boolean;
  categories?: string[];
}

export async function saveSupplier(
  input: SupplierInput,
  id?: string,
): Promise<ActionResult<{ id: string }>> {
  return ok(
    (async () => {
      const api = await serverApi("staff");
      const data = (await (id
        ? unwrap(api.PATCH("/api/v1/catalog/suppliers/{id}/", { params: { path: { id } }, body: noNulls({ ...input }) }))   // edits never restore a removed supplier
        : unwrap(api.POST("/api/v1/catalog/suppliers/", { body: noNulls({ ...input, is_active: input.is_active ?? true }) })))) as { id: string };
      return { id: data.id };
    })(),
  );
}

/** Bring back a removed supplier (PATCH is_active). */
export async function restoreSupplier(id: string): Promise<ActionResult> {
  return ok(
    (async () => {
      const api = await serverApi("staff");
      await unwrap(api.PATCH("/api/v1/catalog/suppliers/{id}/", { params: { path: { id } }, body: { is_active: true } }));
      return undefined;
    })(),
  );
}

export async function deleteSupplier(id: string): Promise<ActionResult> {
  return ok(
    (async () => {
      const api = await serverApi("staff");
      await unwrap(api.DELETE("/api/v1/catalog/suppliers/{id}/", { params: { path: { id } } }));
      return undefined;
    })(),
  );
}

// --- Categories --------------------------------------------------------------

export interface CategoryInput {
  name: string;
  /** Delivery price class: small | medium | large | xl. */
  delivery_size?: string;
  /** Null on a subcategory = inherit the parent's duty class. */
  duty_class: string | null;
  parent?: string | null;
  sort_order?: number;
  /* Requested fields (gap) - sent now, ignored until the backend adds them. */
  is_visible?: boolean;
  image_url?: string | null;
  /** Omitted = made from the name by the backend (then kept, even on rename). */
  slug?: string;
  description?: string;
}

export async function saveCategory(
  input: CategoryInput,
  id?: string,
): Promise<ActionResult<{ id: string }>> {
  if (!input.parent && !input.duty_class) {
    const detail = "Top-level categories need a duty class.";
    return { ok: false, error: { code: "invalid", detail, fieldErrors: { duty_class: [detail] } } };
  }
  return ok(
    (async () => {
      const api = await serverApi("staff");
      // `parent: null` and `duty_class: null` must survive noNulls - they mean
      // "top level" and "inherit the parent's duty class".
      // The schema still types duty_class as a required string (until api:sync
      // after the backend change), hence the cast.
      const body = {
        ...noNulls({ ...input, sort_order: input.sort_order ?? 0 }),
        ...(input.parent !== undefined ? { parent: input.parent } : {}),
        duty_class: input.duty_class,
      } as CategoryBody;
      const data = (await (id
        ? unwrap(api.PATCH("/api/v1/catalog/categories/{id}/", { params: { path: { id } }, body }))
        : unwrap(api.POST("/api/v1/catalog/categories/", { body })))) as { id: string };
      return { id: data.id };
    })(),
  );
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  return ok(
    (async () => {
      const api = await serverApi("staff");
      await unwrap(api.DELETE("/api/v1/catalog/categories/{id}/", { params: { path: { id } } }));
      return undefined;
    })(),
  );
}

// --- Duty classes (settings_admin) -------------------------------------------

export interface DutyInput {
  name: string;
  duty_rate: string;
  applies_to?: string;
  included_in_landed_cost?: boolean;
  /** Requested field (gap): HS code group, e.g. "8517 · 8528". Sent now, ignored until added. */
  hs_codes?: string;
}

export async function saveDutyClass(input: DutyInput, id?: string): Promise<ActionResult<{ id: string }>> {
  return ok(
    (async () => {
      const api = await serverApi("staff");
      const data = (await (id
        ? unwrap(api.PATCH("/api/v1/catalog/duty-classes/{id}/", { params: { path: { id } }, body: noNulls({ ...input, included_in_landed_cost: input.included_in_landed_cost ?? true }) }))
        : unwrap(api.POST("/api/v1/catalog/duty-classes/", { body: noNulls({ ...input, included_in_landed_cost: input.included_in_landed_cost ?? true }) })))) as { id: string };
      return { id: data.id };
    })(),
  );
}

export async function deleteDutyClass(id: string): Promise<ActionResult> {
  return ok(
    (async () => {
      const api = await serverApi("staff");
      await unwrap(api.DELETE("/api/v1/catalog/duty-classes/{id}/", { params: { path: { id } } }));
      return undefined;
    })(),
  );
}

// --- FX rates (settings_admin) -----------------------------------------------

export interface FxInput {
  date: string;
  cny_to_ghs: string;
  buffer_pct?: string;
  source?: string;
}

export async function createFxRate(input: FxInput): Promise<ActionResult<{ id: string }>> {
  return ok(
    (async () => {
      const api = await serverApi("staff");
      const data = (await unwrap(api.POST("/api/v1/campaigns/fx-rates/", { body: noNulls({ ...input, source: input.source ?? "Bank of Ghana" }) }))) as { id: string };
      return { id: data.id };
    })(),
  );
}

export async function deleteFxRate(id: string): Promise<ActionResult> {
  return ok(
    (async () => {
      const api = await serverApi("staff");
      await unwrap(api.DELETE("/api/v1/campaigns/fx-rates/{id}/", { params: { path: { id } } }));
      return undefined;
    })(),
  );
}

// --- Design pass 3: reorder + bulk import --------------------------------------

function isMissing(error: unknown): boolean {
  const api = toApiError(error);
  return api.status === 404 || api.status === 405;
}

/**
 * Persist a new category order (drives the customer Category Browse screen).
 * Proposed POST catalog/categories/reorder/ {order:[{id, sort_order, parent}]};
 * until it exists each changed row is PATCHed.
 */
export async function reorderCategories(
  order: { id: string; sort_order: number; parent: string | null }[],
): Promise<ActionResult<{ saved: number }>> {
  try {
    await rawServerCall("staff", "/api/v1/catalog/categories/reorder/", { method: "POST", body: JSON.stringify({ order }) });
    return { ok: true, data: { saved: order.length } };
  } catch (error) {
    if (!isMissing(error)) return fail(error);
  }
  try {
    const api = await serverApi("staff");
    for (const row of order) {
      await unwrap(
        api.PATCH("/api/v1/catalog/categories/{id}/", {
          params: { path: { id: row.id } },
          body: { sort_order: row.sort_order },
        }),
      );
    }
    return { ok: true, data: { saved: order.length } };
  } catch (error) {
    return fail(error);
  }
}
