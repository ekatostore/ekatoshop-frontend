import { parseISO } from "date-fns";

import type { PillTone } from "@/styles/tokens";
import { ageInDays, policyDay } from "@/lib/format/working-days";

import type { Refund, RefundStatus, TransferStatus } from "./types";

type Tone = PillTone;

/** Refund policy: paid back within this many working days (setting refund.sla_working_days). */
export const REFUND_SLA_DAYS = 5;

export function refundStatusMeta(status: RefundStatus): { label: string; tone: Tone } {
  switch (status) {
    case "completed":
      return { label: "Completed", tone: "good" };
    case "processing":
      return { label: "Processing", tone: "info" };
    case "failed":
      return { label: "Failed", tone: "bad" };
    default:
      return { label: "Queued", tone: "warn" };
  }
}

const FAILURE_SHORT: Record<string, string> = {
  wrong_number: "wrong number",
  invalid_account: "wrong number",
  not_registered: "wrong number",
  insufficient_balance: "low float",
  reversed: "reversed",
};

/** "Failed · wrong number" from the failure code, or a short cut of the provider message. */
export function refundPill(refund: Pick<Refund, "status" | "failure_code" | "failure_reason">): { label: string; tone: Tone } {
  const base = refundStatusMeta(refund.status);
  if (refund.status !== "failed") return base;
  const code = refund.failure_code ? FAILURE_SHORT[refund.failure_code] : undefined;
  const reason = refund.failure_reason ?? "";
  const guess = /not registered|invalid (number|account|msisdn)|wrong number/i.test(reason) ? "wrong number" : undefined;
  const short = code ?? guess;
  return short ? { label: `Failed · ${short}`, tone: "bad" } : base;
}

const PROVIDER_LABEL: Record<string, string> = {
  mtn_momo: "MTN Mobile Money",
  telecel_cash: "Telecel Cash",
  at_money: "AT Money",
  card: "Card (original authorization)",
  bank: "Bank transfer",
  wallet: "Wallet credit",
};

const PROVIDER_SHORT: Record<string, string> = {
  mtn_momo: "MoMo",
  telecel_cash: "Telecel",
  at_money: "AT",
  card: "Card",
  bank: "Bank",
  wallet: "Wallet",
};

/** Batch breakdown row label; refunds without a provider group as "Original method". */
export function providerLabel(provider: string | null | undefined): string {
  return provider ? (PROVIDER_LABEL[provider] ?? provider.replace(/_/g, " ")) : "Original payment method";
}

/** DESTINATION column: "MoMo 024…7788", "Visa …4291". */
export function destinationLabel(refund: Pick<Refund, "destination_provider" | "destination_masked">): string {
  const short = refund.destination_provider ? (PROVIDER_SHORT[refund.destination_provider] ?? "") : "";
  if (refund.destination_masked) return [short, refund.destination_masked].filter(Boolean).join(" ");
  return short || "-";
}

/** Policy day for an open refund (1-based working days since it was opened). */
export function refundPolicyDay(refund: Pick<Refund, "created_at">, now: Date = new Date()): number {
  return policyDay(parseISO(refund.created_at), now);
}

/** AGE column: "4d", red once on day 4+ of the 5-day policy or escalated. */
export function refundAge(
  refund: Pick<Refund, "created_at" | "status" | "escalated">,
  now: Date = new Date(),
): { label: string; urgent: boolean } {
  const days = ageInDays(parseISO(refund.created_at), now);
  const open = refund.status !== "completed";
  const urgent = open && (Boolean(refund.escalated) || refundPolicyDay(refund, now) >= REFUND_SLA_DAYS - 1);
  return { label: `${days}d`, urgent };
}

export function transferStatusMeta(status: TransferStatus): { label: string; tone: Tone } {
  switch (status) {
    case "success":
      return { label: "Success", tone: "good" };
    case "failed":
      return { label: "Failed", tone: "bad" };
    case "reversed":
      return { label: "Reversed", tone: "neutral" };
    default:
      return { label: "Pending", tone: "warn" };
  }
}

export const RESOLUTIONS = [
  { value: "retry", label: "Retry the transfer" },
  { value: "manual_number", label: "Use a different Mobile Money number" },
  { value: "store_credit", label: "Refund to wallet (store credit)" },
] as const;
