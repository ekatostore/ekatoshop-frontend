import { currentBand, shortCode } from "@/features/ops-campaigns/metrics";
import type { CampaignAdmin } from "@/features/ops-campaigns/types";
import { formatWhole, toPesewas } from "@/lib/format/money";

/** The campaign fields "Place order" needs - kept small so they can cross to the client. */
export type OrderableCampaign = Pick<
  CampaignAdmin,
  "id" | "code" | "title" | "product_title" | "committed_units" | "moq_target" | "per_buyer_cap" | "tiers" | "status"
>;

/** "#2041 HP 250 G9 · 80/100 · T2 ₵4,250" */
export function campaignOption(c: OrderableCampaign): string {
  const band = currentBand(c);
  const price = band ? ` ₵${formatWhole(band.tier.unit_price_ghs)}` : "";
  return `#${shortCode(c.code)} ${c.product_title || c.title} · ${c.committed_units}/${c.moq_target}${band ? ` · T${band.index}${price}` : ""}`;
}

export interface OrderQuote {
  tierIndex: number | null;
  /** Pesewas per unit. */
  unit: number;
  lines: number;
  delivery: number;
  total: number;
  /** Max units this buyer may take. */
  max: number;
}

/**
 * Price an order the way checkout does: the tier on sale now (for the next
 * unit), locked on payment. Delivery is added once per order.
 */
export function quote(c: OrderableCampaign, quantity: number, deliveryFee: string | null | undefined): OrderQuote {
  const band = currentBand({ tiers: c.tiers, committed_units: c.committed_units + 1 });
  const unit = band ? toPesewas(band.tier.unit_price_ghs) : 0;
  const max = c.per_buyer_cap && c.per_buyer_cap > 0 ? c.per_buyer_cap : 99;
  const q = Math.max(1, Math.min(max, Math.floor(quantity) || 1));
  const delivery = deliveryFee ? toPesewas(deliveryFee) : 0;
  return { tierIndex: band?.index ?? null, unit, lines: unit * q, delivery, total: unit * q + delivery, max };
}

export type StaffPaymentMethod = "momo" | "cash" | "payment_link";

/**
 * Recording money already collected (MoMo reference, cash) is Owner/Finance
 * only - the money permission (decision, design pass 3). Everyone who can
 * place orders can still send a payment link.
 */
export function paymentMethods(canMoveMoney: boolean): { allowed: StaffPaymentMethod[]; initial: StaffPaymentMethod } {
  return canMoveMoney
    ? { allowed: ["momo", "cash", "payment_link"], initial: "momo" }
    : { allowed: ["payment_link"], initial: "payment_link" };
}
