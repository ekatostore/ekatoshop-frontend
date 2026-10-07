import type { OwnReview } from "@/features/reviews/types";
import type { Paginated } from "@/features/shop/types";

export type { Paginated };

export type OrderStatus = "awaiting_moq" | "ordered" | "in_transit" | "delivered" | "cancelled";
export type EscrowState = "pending" | "held" | "released" | "refunded";

export interface CustomerOrder {
  /** Delivered: the buyer can rate it (or edit their review). */
  can_review?: boolean;
  /** Proof of delivery: shown while waiting to be handed over. */
  handover_code?: string | null;
  /** "Undo cancel": until when the buyer can undo a waiting cancellation. */
  cancel_undo_until?: string | null;
  ready_for_handover_at?: string | null;
  /** Refunds > destination allows instant wallet credit when cancelling. */
  refund_wallet_option?: boolean;
  review?: OwnReview | null;
  id: string;
  code: string;
  campaign: string;
  campaign_code: string;
  campaign_title: string;
  tier_label: string;
  quantity: number;
  unit_price_locked: string;
  delivery_fee?: string;
  vat_amount?: string;
  total_amount: string;
  status: OrderStatus;
  escrow_state?: EscrowState;
  created_at: string;
}

export interface TrackingEvent {
  to_stage: string;
  stage_date: string | null;
  new_eta: string | null;
}

export interface OrderTracking {
  shipment_code: string | null;
  mode: string;
  route: string;
  stage: string | null;
  eta: string | null;
  exception: boolean;
  events: TrackingEvent[];
  /** Present when the order hasn't shipped yet. */
  detail?: string;
}

/** Customer-facing cancel reasons. Sent as a plain string; labels are ours. */
export const CANCEL_REASONS = [
  { value: "changed_mind", label: "I changed my mind" },
  { value: "taking_too_long", label: "It's taking too long" },
  { value: "cheaper", label: "I found it cheaper elsewhere" },
  { value: "need_money", label: "I need the money" },
] as const;
