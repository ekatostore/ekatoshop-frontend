/** A checkout payment method (proposed GET finance/payment-methods/). */
export interface PaymentMethod {
  id: string;
  provider: string;
  label: string;
  /** on · off · manual (manual confirm, e.g. bank transfer). */
  status: "on" | "off" | "manual";
  is_default?: boolean;
  /** Display fee, e.g. "1.0%" or "2.9% + ₵1". */
  fee: string;
  /** "Instant", "T+2", "Up to 2h". */
  settles: string;
  allow_refunds?: boolean;
  /** Last four of the stored key - the key itself is never returned. */
  key_last4?: string | null;
}

export const PROVIDERS = [
  { value: "paystack_momo_mtn", label: "Paystack · MTN Mobile Money" },
  { value: "paystack_telecel", label: "Paystack · Telecel Cash" },
  { value: "paystack_card", label: "Paystack · Card (Visa / Mastercard)" },
  { value: "hubtel_momo_mtn", label: "Hubtel · MTN Mobile Money" },
  { value: "hubtel_airteltigo", label: "Hubtel · AirtelTigo Money" },
  { value: "bank_transfer", label: "Bank transfer (manual confirm)" },
] as const;

export const SETTLEMENTS = ["Instant", "T+1", "T+2", "Up to 2h"] as const;

export function paymentStatusPill(m: PaymentMethod): { label: string; tone: "good" | "warn" | "neutral" } {
  if (m.status === "manual") return { label: "Manual confirm", tone: "warn" };
  if (m.status === "off") return { label: "Off", tone: "neutral" };
  return { label: m.is_default ? "On · default" : "On", tone: "good" };
}
