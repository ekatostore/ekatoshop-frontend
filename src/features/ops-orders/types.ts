import type { EscrowState, OrderStatus } from "@/features/orders/types";
import type { Paginated } from "@/features/shop/types";

export type { EscrowState, OrderStatus, Paginated };

export type PaymentChannel = "mobile_money" | "bank" | "card_hosted" | "wallet";
export type PaymentStatus = "pending" | "confirming" | "succeeded" | "failed";

export interface OrderEvent {
  id: string;
  type: string;
  description?: string;
  actor: string | null;
  /** Staff display name for `actor` - requested from the backend (gap); falls back to "Staff". */
  actor_name?: string | null;
  created_at: string;
}

export interface Payment {
  id: string;
  channel: PaymentChannel;
  amount: string;
  status: PaymentStatus | string;
  paystack_reference?: string | null;
  is_manual?: boolean;
  paid_at?: string | null;
  created_at: string;
  /* ── Requested from the backend (gap) - rendered when present ── */
  /** "MTN MoMo", "Telecel Cash", "Visa", "GCB Bank". */
  provider?: string | null;
  /** The network/bank's own reference, e.g. "MM-8841-2Q7". */
  provider_reference?: string | null;
  /** Card payments: last four digits. */
  card_last4?: string | null;
}

export type RefundStatus = "queued" | "processing" | "completed" | "failed";

export interface AdminOrder {
  /** Proof of delivery: ready, waiting for the buyer's code. */
  ready_for_handover_at?: string | null;
  handed_over_at?: string | null;
  id: string;
  code: string;
  customer: string;
  customer_name?: string;
  customer_phone?: string;
  customer_avatar_url?: string | null;
  campaign: string;
  campaign_code?: string;
  campaign_title?: string;
  chosen_tier: string;
  tier_label?: string;
  quantity: number;
  unit_price_locked: string;
  delivery_fee?: string;
  vat_amount?: string;
  total_amount: string;
  status: OrderStatus;
  escrow_state?: EscrowState;
  is_held?: boolean;
  hold_reason?: string;
  placed_via?: string;
  ship_to_snapshot?: Record<string, unknown> | null;
  cancel_reason?: string;
  shipment_id?: string | null;
  events: OrderEvent[];
  payments: Payment[];
  created_at: string;
  updated_at: string;

  /* ── Requested from the backend (gap) - every screen falls back without them ── */
  /** Tier sequence (1-based) for the "T2 · 4,250" column. */
  tier_sequence?: number | null;
  /** PO this order was released into - "Ordered · PO-0488". */
  purchase_order_id?: string | null;
  po_code?: string | null;
  /** Shipment position - "Customs · Tema". */
  shipment_code?: string | null;
  shipment_stage?: string | null;
  shipment_location?: string | null;
  /** Latest refund on a cancelled order - "Refund pending". */
  refund_id?: string | null;
  refund_status?: RefundStatus | null;
  /** Delivery region from ship_to (e.g. "Greater Accra") for the Region filter. */
  region?: string | null;
  /** Server-computed next step for the master list; overrides the client rule. */
  next_action?: { code: string; label: string } | null;
  /** Headline product for the line item. */
  product_title?: string | null;
  product_sku?: string | null;
  product_image?: string | null;
}

export interface AdminOrderQuery {
  page?: number;
  /** Campaign UUID - the API's `campaign` filter. */
  campaign?: string;
  ordering?: string;
  search?: string;
  status?: OrderStatus;
  escrow_state?: EscrowState;
  is_held?: boolean;
  /* ── Requested filters (gap). Sent now; the API ignores them until it supports them. ── */
  /** ISO date, inclusive. */
  created_after?: string;
  region?: string;
  customer?: string;
  chosen_tier?: string;
  payment_status?: PaymentStatus;
  /** Orders with an open (queued/processing/failed) refund. */
  refund_open?: boolean;
}

/** GET platform/analytics/operations/ - drives the status tab counts. */
export interface OperationsSummary {
  orders_by_status: Partial<Record<OrderStatus, number>>;
  open_refunds: number;
  shipments_in_transit: number;
}
