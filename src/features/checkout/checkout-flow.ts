import { MOMO_PROVIDERS, nationalPhone, type MomoProvider } from "@/features/shop/campaign-math";

export interface DeliveryQuote {
  method: "delivery" | "pickup";
  available: boolean;
  fee: string;
  reason: string;
  size?: string;
  zone_label?: string;
  pickup?: { available: boolean; location: string };
}

/**
 * Pure rules for checkout against the server contract (S1–S5, S12): reading
 * the quote, turning 409s into one clear next step, and choosing the payment
 * screen from the response. The server computes every amount; nothing here
 * is charged.
 */

export interface Quote {
  tierId: string | null;
  tierLabel: string | null;
  unitPrice: number;
  quantity: number;
  subtotal: number;
  deliveryFee: number;
  /** Why this delivery fee (size x zone), or pickup; available=false -> pickup only. */
  delivery?: DeliveryQuote | null;
  walletApplied: number;
  total: number;
  amountDue: number;
  priceHeldUntil: string | null;
  unitsToMoq: number | null;
  dutyNote: string | null;
  vatIncluded: boolean;
}

const n = (v: unknown): number => {
  const x = typeof v === "number" ? v : typeof v === "string" ? Number(v) : Number.NaN;
  return Number.isFinite(x) ? x : 0;
};
const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
const rec = (v: unknown): Record<string, unknown> | null => (typeof v === "object" && v !== null ? (v as Record<string, unknown>) : null);

/** `POST shop/checkout/quote/` → Quote. Null when the shape isn't a quote. */
export function parseQuote(raw: unknown): Quote | null {
  const q = rec(raw);
  if (!q || q.total === undefined) return null;
  const tier = rec(q.tier);
  const quantity = n(q.quantity);
  const subtotal = n(q.subtotal);
  return {
    tierId: str(tier?.id),
    tierLabel: str(tier?.label),
    unitPrice: tier?.unit_price_ghs !== undefined ? n(tier.unit_price_ghs) : quantity ? subtotal / quantity : 0,
    quantity,
    subtotal,
    deliveryFee: n(q.delivery_fee),
    delivery: (rec(q.delivery) as DeliveryQuote | null) ?? null,
    walletApplied: n(q.wallet_applied),
    total: n(q.total),
    amountDue: q.amount_due !== undefined ? n(q.amount_due) : n(q.total),
    priceHeldUntil: str(q.price_held_until),
    unitsToMoq: q.units_to_moq === undefined || q.units_to_moq === null ? null : n(q.units_to_moq),
    dutyNote: str(q.duty_note),
    vatIncluded: q.vat_included === true,
  };
}

export type Conflict =
  | { kind: "tier_changed"; tier: { id: string | null; label: string | null; price: number }; message: string }
  | { kind: "quote_changed"; quote: Quote | null; message: string }
  | { kind: "hold_expired"; message: string }
  | { kind: "not_payable"; message: string }
  | { kind: "delivery_required"; message: string }
  | { kind: "other"; message: string };

const money = (v: number) => `GHS ${Math.round(v).toLocaleString("en-GH")}`;

/** One plain next step per checkout error. */
export function readConflict(error: { code: string; detail: string; body?: Record<string, unknown> }): Conflict {
  switch (error.code) {
    case "tier_changed": {
      const t = rec(error.body?.current_tier);
      const price = n(t?.unit_price_ghs);
      const label = str(t?.label);
      return {
        kind: "tier_changed",
        tier: { id: str(t?.id), label, price },
        message: `The group moved to ${label ?? "a new tier"}${price ? ` · ${money(price)} per unit` : ""} while you were checking out. Check the new total and pay again.`,
      };
    }
    case "quote_changed": {
      const quote = parseQuote(error.body?.quote);
      return { kind: "quote_changed", quote, message: quote ? `Your total changed to ${money(quote.amountDue)}. Check it and pay again.` : "Your total changed. Check it and pay again." };
    }
    case "price_hold_expired":
      return { kind: "hold_expired", message: "Your price hold ran out, so nothing was charged. We’ve refreshed the price - pay again to join." };
    case "order_not_payable":
      return { kind: "not_payable", message: "This order is already paid or was cancelled." };
    case "delivery_required":
      return { kind: "delivery_required", message: "Add a delivery address so we can work out delivery." };
    default:
      return { kind: "other", message: error.detail || "Something went wrong. Nothing was charged - try again." };
  }
}

export interface PaymentResponse {
  reference?: string | null;
  status?: string | null;
  charge_status?: string | null;
  display_text?: string | null;
  expires_at?: string | null;
  access_code?: string | null;
  authorization_url?: string | null;
  transfer?: { bank: string; account_name: string; account_number: string; amount: string | number; expires_at: string } | null;
}

export type NextScreen = "transfer" | "done" | "failed" | "otp" | "prompt" | "popup";

/** Which screen follows a checkout / pay-again response. */
export function nextScreen(p: PaymentResponse, method: "momo" | "card" | "saved_card" | "transfer"): NextScreen {
  if (p.transfer) return "transfer";
  const status = (p.status ?? "").toLowerCase();
  const charge = (p.charge_status ?? "").toLowerCase();
  if (status === "success" || status === "succeeded") return "done";
  if (status === "failed" || charge === "failed") return "failed";
  if (charge === "send_otp") return "otp";
  if (charge === "pay_offline" || (method === "momo" && charge && !p.access_code)) return "prompt";
  if (p.access_code || p.authorization_url) return "popup";
  // A pending saved-card charge settles server-side; poll it like a prompt.
  if (method === "saved_card" && p.reference) return "prompt";
  // No gateway step at all: the wallet covered it.
  return "done";
}

export interface OrderPayment {
  method?: string | null;
  provider?: string | null;
  masked_number?: string | null;
  card_last4?: string | null;
  reference?: string | null;
}

/** "MTN Mobile Money · 024 551 7788" / "Card •••• 4242" / "Bank transfer". */
export function paidWith(p: OrderPayment | null | undefined): string | null {
  if (!p) return null;
  const method = (p.method ?? "").toLowerCase();
  if (method === "momo" || p.masked_number) {
    const name = MOMO_PROVIDERS[(p.provider ?? "") as MomoProvider] ?? "Mobile Money";
    return p.masked_number ? `${name} · ${nationalPhone(p.masked_number)}` : name;
  }
  if (method === "card" || method === "saved_card" || p.card_last4) return p.card_last4 ? `Card •••• ${p.card_last4}` : "Card";
  if (method === "transfer") return "Bank transfer";
  if (method === "wallet") return "Wallet credit";
  return null;
}
