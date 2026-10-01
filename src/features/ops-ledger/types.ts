import type { Paginated } from "@/features/shop/types";

export type { Paginated };

export interface FinancialSummary {
  cash_paystack: string;
  cash_holding: string;
  escrow_held: string;
  refund_liability: string;
  wallet_liability: string;
  sales_revenue: string;
  processing_fees: string;
  float_cover_ratio: string | null;
  float_ok: boolean;
}

export interface AccountBalance {
  code: string;
  name: string;
  type: string;
  currency: string;
  debit_total: string;
  credit_total: string;
  balance: string;
}

export type ReconResult = "matched" | "provider_only" | "missing_at_provider" | "amount_mismatch";

export interface ReconLine {
  id: string;
  provider_ref?: string;
  matched_ref?: string;
  amount: string;
  result: ReconResult | string;
  diff_amount?: string | null;
  resolution?: string;
  /* ── Requested from the backend (see docs/API-GAPS-FINANCE.md) ── */
  /** Payer/payee phone from the statement. */
  phone?: string | null;
  /** Human label for the matched ledger item: "KG-10472 · payment in", "RF-2188 · refund out". */
  ledger_label?: string | null;
  order_id?: string | null;
  refund_id?: string | null;
}

export interface ReconciliationRun {
  id: string;
  provider?: string;
  statement_date: string;
  statement_lines?: number;
  matched?: number;
  created_at: string;
  lines?: ReconLine[];
  /** Requested: set once the matched lines were accepted. */
  accepted_at?: string | null;
}

export interface StatementLine {
  reference: string;
  amount: string;
  /** Requested: kept on the line for the PHONE column. */
  phone?: string;
}

export const RECON_PROVIDERS = [
  { value: "mtn_momo", label: "MTN MoMo" },
  { value: "telecel_cash", label: "Telecel Cash" },
  { value: "at_money", label: "AT Money" },
  { value: "paystack", label: "Paystack" },
] as const;

export type ReconProvider = (typeof RECON_PROVIDERS)[number]["value"];

export function isReconProvider(value: string): value is ReconProvider {
  return RECON_PROVIDERS.some((p) => p.value === value);
}

export function reconProviderLabel(provider: string | undefined): string {
  return RECON_PROVIDERS.find((p) => p.value === provider)?.label ?? (provider ? provider.replace(/_/g, " ") : "Statement");
}

export type SourceType =
  | "payment" | "release" | "refund" | "supplier_payment"
  | "settlement" | "wallet" | "adjustment" | "reconciliation" | "reversal";

export const SOURCE_TYPES: { value: SourceType; label: string }[] = [
  { value: "payment", label: "Customer payment" },
  { value: "release", label: "Escrow release" },
  { value: "refund", label: "Refund" },
  { value: "supplier_payment", label: "Supplier payment" },
  { value: "settlement", label: "Settlement" },
  { value: "wallet", label: "Wallet" },
  { value: "adjustment", label: "Adjustment" },
  { value: "reconciliation", label: "Reconciliation" },
  { value: "reversal", label: "Reversal" },
];

export interface JournalLine {
  id: string;
  account: string;
  account_code?: string;
  account_name?: string;
  debit_amount: string;
  credit_amount: string;
  currency?: string;
  posted_at?: string;
}

export interface JournalEntry {
  id: string;
  entry_no: number;
  posted_at?: string;
  source_type: string;
  source_id?: string | null;
  description?: string;
  lines: JournalLine[];
}

export interface JournalQuery {
  page?: number;
  search?: string;
  source_type?: string;
  posted_from?: string;
  posted_to?: string;
}

export interface Settlement {
  id: string;
  paystack_settlement_id: string;
  amount: string;
  fees_deducted?: string;
  destination?: string;
  status?: string;
  settled_at: string;
  note?: string;
  created_at?: string;
}
