import type { Paginated } from "@/features/shop/types";

export type { Paginated };

export type CampaignStatus =
  | "draft"
  | "live"
  | "closing"
  | "target_met"
  | "failed"
  | "cancelled";

export interface AdminTier {
  id: string;
  campaign: string;
  label: string;
  sequence: number;
  unit_price_ghs: string;
  min_quantity: number | null;
  max_quantity: number | null;
  perks?: unknown;
  is_active?: boolean;
}

export interface AdminImage {
  id: string;
  campaign: string;
  url: string;
  sort_order: number;
}

export interface CampaignAdmin {
  id: string;
  code: string;
  product: string;
  product_title?: string;
  product_sku?: string;
  supplier: string;
  supplier_name?: string;
  category: string;
  category_name?: string;
  relaunch_of: string | null;
  title: string;
  description?: string;
  status: CampaignStatus;
  moq_target: number;
  committed_units: number;
  per_buyer_cap: number | null;
  deadline: string;
  original_deadline: string | null;
  extensions_used: number;
  keep_selling_after_moq?: boolean;
  landed_cost_cny: string | null;
  landed_cost_ghs: string | null;
  fx_rate: string | null;
  tiers_locked: boolean;
  published_at: string | null;
  progress: number;
  /** Supplier listing (e.g. a 1688.com URL) for reordering; "" when unset. */
  supplier_product_url?: string;
  /** Σ total_amount of this campaign's orders still held in escrow (decimal string).
   *  On a failed campaign this is the still-unrefunded amount - a liability. */
  held_ghs: string;
  participants_count: number;
  /** The tier the next buyer pays; null/empty when the campaign has no tiers. */
  current_tier: CurrentTier | null;
  /** Short public link, e.g. https://ekatostore.com/c/2044-hp-250-g9. */
  share_url: string;
  /** Launch broadcast counts per channel - filled on the publish response only. */
  broadcast: BroadcastCounts | null;
  tiers: AdminTier[];
  images: AdminImage[];
  created_at: string;
  updated_at: string;
}

// A type alias (not an interface) so it stays assignable to the generated
// schema's open `{ [key: string]: unknown }` shape for this field.
export type CurrentTier = {
  id: string;
  sequence: number;
  unit_price_ghs: string;
};

export type BroadcastChannel = "whatsapp" | "push" | "sms" | "email";

/** `{ whatsapp: 1240, push: 8412, sms: 0 }` - channels absent were not sent. */
export type BroadcastCounts = Partial<Record<BroadcastChannel, number>>;

/** Sort fields the list endpoint documents; prefix `-` for descending. */
export type CampaignOrdering =
  | "deadline" | "-deadline"
  | "created_at" | "-created_at"
  | "committed_units" | "-committed_units"
  | "progress" | "-progress";

export interface CampaignListQuery {
  page?: number;
  search?: string;
  status?: CampaignStatus;
  /** Several statuses at once (sent comma-separated). */
  status__in?: CampaignStatus[];
  supplier?: string;
  category?: string;
  product?: string;
  ordering?: CampaignOrdering;
}

/** A picker result: an id plus what to show for it. */
export interface ResourceOption {
  id: string;
  label: string;
  sublabel?: string;
  /** Extra raw fields a form may use on selection (e.g. a product's category). */
  meta?: Record<string, string | number | null | undefined>;
}

export interface FacetCount {
  id: string;
  name: string;
  count: number;
}

export interface CampaignFacets {
  status: Record<string, number>;
  category: FacetCount[];
  supplier: FacetCount[];
}

/* ───────── Aggregates (GET campaigns/summary/, campaigns/{id}/stats/) ───────── */

export interface CampaignSummary {
  live: number;
  near_moq: number;
  closing_24h: number;
  /** null unless the viewer has ledger_finance:view (the keys are always present). */
  funds_held_ghs: string | null;
  refund_liability_ghs: string | null;
}

export interface CampaignStats {
  participants: number;
  /** Decimal string, e.g. "1.95". */
  avg_units_per_buyer: string;
  held_ghs: string;
  /** Server projection: trailing 7-day rate × days remaining. */
  projected_units_at_close: number;
  /** Goods revenue vs landed cost, e.g. "19.4"; empty/null without a landed cost. */
  blended_margin_pct: string | null;
  tiers: { tier_id: string; sequence: number; unit_price_ghs: string; units: number }[];
  /** 14 days ending on the close date (or today once closed). */
  daily_commitments: { date: string; units: number }[];
  latest: { customer_name: string; units: number; created_at: string }[];
}

/* ───────── Messaging (nudge, launch reach) ───────── */

export interface AudienceReach {
  channel: BroadcastChannel | string;
  size: number;
  list_id?: string | null;
  name?: string;
  unit_cost_ghs?: string;
}

/** Body of `publish/` - omit entirely to publish without a broadcast. */
export interface PublishNotify {
  whatsapp_list_id: string | null;
  push: boolean;
  sms: boolean;
}
