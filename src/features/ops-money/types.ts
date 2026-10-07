import type { Paginated } from "@/features/shop/types";

export type { Paginated };

export type RefundStatus = "queued" | "processing" | "completed" | "failed";
export type TransferStatus = "pending" | "success" | "failed" | "reversed";
/** `split_refund`: one part of a refund split across several payments. */
export type TransferPurpose = "refund" | "split_refund" | "owner_sweep";
export type Resolution = "retry" | "manual_number" | "store_credit";

export interface Refund {
  id: string;
  /** Over the instant limit or a risk rule: sent only when staff approve (Process). */
  held_for_review?: boolean;
  review_reason?: string;
  code: string;
  order: string;
  order_code: string;
  customer_name?: string;
  campaign_code?: string;
  campaign_title?: string;
  amount: string;
  destination_method?: string;
  status: RefundStatus;
  failure_reason?: string;
  resolution?: string;
  attempts?: number;
  escalated?: boolean;
  sla_due_at: string;
  completed_at: string | null;
  created_at: string;

  /* ── Requested from the backend (see docs/API-GAPS-FINANCE.md) ── */
  customer_id?: string | null;
  customer_phone?: string | null;
  campaign_id?: string | null;
  /** Where the money goes, e.g. "mtn_momo", "telecel_cash", "card", "bank". */
  destination_provider?: string | null;
  /** Masked payout target, e.g. "024…7788" or "…4291". */
  destination_masked?: string | null;
  /** Machine-readable failure, e.g. "wrong_number" - pairs with failure_reason. */
  failure_code?: string | null;
  last_attempt_at?: string | null;
}

/** GET finance/refunds/summary/ (proposed) - or assembled from list pages. */
export interface RefundSummary {
  queued: { count: number; amount: string | null };
  processing: { count: number; amount: string | null };
  completed_30d: { count: number; amount: string | null };
  failed: { count: number; amount: string | null };
}

export interface Transfer {
  id: string;
  purpose: TransferPurpose;
  /** Set on the parts of a refund split across payments (may come as a flag rather than a purpose). */
  split_refund?: boolean;
  /** Reversals to a card come back as "card". */
  destination: "bank" | "momo" | "card" | (string & {});
  amount: string;
  fee: string | null;
  status: TransferStatus;
  paystack_transfer_code: string | null;
  reference: string;
  failure_reason?: string;
  completed_at: string | null;
  created_at: string;
}

export interface RefundQuery {
  page?: number;
  search?: string;
  status?: RefundStatus;
  escalated?: boolean;
  order?: string;
}

export interface TransferQuery {
  page?: number;
  search?: string;
  status?: TransferStatus;
  /** The API filters by these only; split parts are found under "refund". */
  purpose?: Exclude<TransferPurpose, "split_refund">;
}
