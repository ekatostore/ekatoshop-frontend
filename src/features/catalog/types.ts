import type { Paginated } from "@/features/shop/types";

export type { Paginated };

export interface DutyClass {
  id: string;
  name: string;
  duty_rate: string;
  applies_to?: string;
  included_in_landed_cost?: boolean;
  /** Requested: HS code group, e.g. "8517 · 8528". */
  hs_codes?: string;
  created_at?: string;
  updated_at?: string;
}

export interface Category {
  /** Delivery price class: small | medium | large | xl ("" on a product = the category's). */
  delivery_size?: string;
  id: string;
  name: string;
  parent: string | null;
  sort_order?: number;
  /**
   * Null on a subcategory = inherit the parent's duty class (decision, design
   * pass 3). Top-level categories always have one. The generated schema still
   * types it as required until the backend change lands and `api:sync` runs.
   */
  duty_class: string | null;
  duty_class_name?: string;
  /** Requested: the class actually applied (own, else the parent's). */
  effective_duty_class?: string | null;
  created_at?: string;
  updated_at?: string;
  /* ── Requested from the backend (see docs/API-GAPS-CATALOG-CRM.md) ── */
  /** Shown on the customer Category Browse screen. */
  is_visible?: boolean;
  /** Icon / cover image (Cloudinary URL). */
  image_url?: string | null;
  /** The category page's address: /categories/<slug>. Set once from the name; kept on rename. */
  slug?: string;
  /** Intro at the top of the category page, also its search-result description. */
  description?: string;
  product_count?: number;
  live_campaign_count?: number;
}

export interface Supplier {
  id: string;
  company_name: string;
  city?: string;
  country?: string;
  contact_person?: string;
  whatsapp_phone?: string;
  email?: string;
  min_order_qty?: number;
  lead_time_min?: number | null;
  lead_time_max?: number | null;
  incoterm?: string;
  payment_terms?: string;
  /** A number from the API (0.94 or 94); older rows may send a string. */
  on_time_rate?: number | string | null;
  /** A number from the API (0.012 or 1.2); older rows may send a string. */
  defect_rate?: number | string | null;
  categories?: string[];
  is_active?: boolean;
  /* ── Requested ── */
  created_at?: string;
  po_count?: number;
  /** Average actual lead time from delivered POs, days. */
  avg_lead_days?: number | string | null;
}

export interface ProductMedia {
  id: string;
  product: string;
  url: string;
  kind: "image" | "doc";
  sort_order?: number;
}

export interface Product {
  /** Delivery price class: small | medium | large | xl ("" on a product = the category's). */
  delivery_size?: string;
  id: string;
  sku_code: string;
  title: string;
  title_translations?: Record<string, unknown>;
  specs?: Record<string, unknown>;
  category: string;
  category_name?: string;
  default_supplier: string | null;
  landed_cost_last: string | null;
  last_tier_price: string | null;
  warranty_note?: string;
  is_active?: boolean;
  media: ProductMedia[];
  created_at?: string;
  updated_at?: string;
  /* ── Requested ── */
  /** What the same item sells for in Ghanaian shops (GHS) - the "is this a deal?" check. */
  local_retail_ref?: string | null;
  default_supplier_name?: string | null;
  campaign_count?: number;
  live_campaign_count?: number;
}

export interface FxRate {
  id: string;
  date: string;
  source?: string;
  cny_to_ghs: string;
  buffer_pct?: string;
  effective_rate?: string;
  created_at?: string;
}

export type CatalogTab = "products" | "suppliers" | "categories" | "duty" | "fx";
