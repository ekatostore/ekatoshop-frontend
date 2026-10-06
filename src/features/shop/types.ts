/**
 * Shop-facing types, declared here rather than pulled from the generated schema
 * so component props stay stable and readable. The server fetchers cast the API
 * responses to these. Mirrors `CustomerCampaign` and friends from the contract.
 *
 * Money is a decimal string throughout - parse only to display, never compute.
 */

export type ShopStatus = "live" | "closing" | "target_met" | "failed" | "cancelled" | "draft";

export interface ShopTier {
  id: string;
  label: string;
  sequence: number;
  unit_price_ghs: string;
  min_quantity: number | null;
  max_quantity: number | null;
  perks?: unknown;
  /** Server-computed band state (S1). */
  state?: "closed" | "current" | "upcoming";
  units_to_unlock?: number;
}

/** "Where your money goes" (setting campaign.price_breakdown; amounts only in "amounts" mode). */
export interface PriceBreakdownPart {
  key: "factory" | "shipping" | "duty" | "landed" | "vat" | "ekatostore";
  label: string;
  hint: string;
  percent: number;
  amount?: string;
}
export interface PriceBreakdown {
  mode: "percent" | "amounts";
  price: string;
  vat_included: boolean;
  split: boolean;
  parts: PriceBreakdownPart[];
  note: string;
}

/** Verified reviews of a product, across all its group buys. */
export interface ReviewSummary {
  count: number;
  average: number | null;
  distribution: Record<"5" | "4" | "3" | "2" | "1", number>;
}
export interface PublicReview {
  id: string;
  rating: number;
  body: string;
  photos: string[];
  author: string;
  campaign_code: string | null;
  created_at: string;
  verified: boolean;
}

export interface ShopImage {
  id: string;
  url: string;
  sort_order: number;
}

export interface ShopCampaign {
  id: string;
  code: string;
  title: string;
  description: string;
  status: ShopStatus;
  moq_target: number;
  committed_units: number;
  /** 0–1 double from the backend. */
  progress: number;
  per_buyer_cap: number | null;
  deadline: string;
  keep_selling_after_moq: boolean;
  product_title: string;
  product_specs: Record<string, unknown> | null;
  category_id: string;
  category_name: string;
  /** For links to /categories/<slug>. */
  category_slug?: string | null;
  tiers: ShopTier[];
  images: ShopImage[];
  /* Proposed (docs/API-GAPS-SHOP-CHECKOUT.md S1/S7/S10) - optional until the backend sends them. */
  current_tier_id?: string | null;
  retail_price_ghs?: string | null;
  buyers_count?: number | null;
  published_at?: string | null;
  target_met_at?: string | null;
  estimated_delivery?: { from: string; to: string } | null;
  timeline?: CampaignMilestone[] | null;
  /** Detail only. */
  price_breakdown?: PriceBreakdown | null;
  /** Detail only. */
  review_summary?: ReviewSummary | null;
  units_to_go?: number | null;
  closed_at?: string | null;
  failure_reason_public?: string | null;
  relaunch_interest?: number | null;
  is_saved?: boolean;
}

export interface CampaignMilestone {
  stage: string;
  label: string;
  date: string | null;
  estimated: boolean;
  state: "done" | "current" | "upcoming";
}

/** Public category chip: only categories with at least one live campaign. */
export interface ShopCategory {
  id: string;
  name: string;
  parent: string | null;
  sort_order: number;
  campaign_count: number;
  /** /categories/<slug> - permanent, readable. */
  slug?: string;
  /** Intro for the category page (may be empty). */
  description?: string;
}

/** GET /shop/categories/<slug>/ - one category page, even with nothing open. */
export interface ShopCategoryPage {
  id: string;
  name: string;
  slug: string;
  description: string;
  image_url: string;
  /** Open group buys here, subcategories included. */
  campaign_count: number;
  parent: { id: string; name: string; slug: string } | null;
  children: Array<{ id: string; name: string; slug: string; campaign_count: number }>;
}

/** The group-buy summary embedded in each saved row (shop/saved/). */
export interface SavedCard {
  id: string;
  code: string;
  status: string;
  unit_price_ghs: string | null;
  committed_units: number;
  moq_target: number;
  deadline: string;
  closed_at: string | null;
  image_url: string | null;
}

export interface SavedCampaign {
  id: string;
  campaign: string;
  campaign_title: string;
  campaign_card?: SavedCard | null;
  created_at: string;
}

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

/** Filters the customer feed accepts. `category` is a uuid from
 *  `GET /shop/categories/`; `ordering` is one of the whitelisted sort fields. */
export interface CampaignQuery {
  page?: number;
  search?: string;
  status?: "live" | "closing" | "target_met";
  ordering?: ShopOrdering;
  category?: string;
}

/** The `ordering` enum the feed accepts (each with a `-` descending form). */
export type ShopOrdering =
  | "deadline"
  | "-deadline"
  | "committed_units"
  | "-committed_units"
  | "created_at"
  | "-created_at";

export const SHOP_ORDERINGS: readonly ShopOrdering[] = [
  "deadline",
  "-deadline",
  "committed_units",
  "-committed_units",
  "created_at",
  "-created_at",
];
