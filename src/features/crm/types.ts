import type { Paginated } from "@/features/shop/types";

export type { Paginated };

export interface CustomerRow {
  id: string;
  full_name?: string;
  phone: string;
  email?: string;
  wallet_balance?: string;
  created_at: string;
  is_suspended?: boolean;
  order_count: number;
  lifetime_value: string;
  held_funds: string;
}

export interface CustomerAddress {
  id?: string;
  line1: string;
  line2?: string;
  area?: string;
  city?: string;
  is_default?: boolean;
  delivery_fee?: string | null;
  /** Pickup / delivery contact if not the customer. */
  contact_phone?: string | null;
  label?: string;
}

export interface CustomerDetail extends CustomerRow {
  /** Customer protections: locked with "Not you?", or a payout number needing review. */
  payouts_frozen?: boolean;
  payout_needs_review?: boolean;
  payout_hold_until?: string | null;
  /** Profile photo; null → initials. */
  avatar_url?: string | null;
  referral_code: string;
  preferred_channel?: string;
  language?: string;
  phone_verified?: boolean;
  orders_by_status: Record<string, number>;

  /* ── Requested from the backend (see docs/API-GAPS-CATALOG-CRM.md) ── */
  addresses?: CustomerAddress[];
  /** How they usually pay, e.g. { provider: "MTN MoMo", number: "0552109043" }. */
  pay_method?: { provider: string; number?: string | null } | null;
  /** Where refunds go. */
  payout?: { provider: string; number?: string | null } | null;
  referred_count?: number;
  refunded_total?: string;
  cancelled_by_buyer?: number;
}

export interface CustomerNote {
  id: string;
  customer: string;
  author: string | null;
  /** Requested: staff display name for `author`. */
  author_name?: string | null;
  body: string;
  created_at: string;
}

export interface CustomerQuery {
  page?: number;
  search?: string;
  is_suspended?: boolean;
}
