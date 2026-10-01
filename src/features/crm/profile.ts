import { format, parseISO } from "date-fns";

import type { AdminOrder } from "@/features/ops-orders/types";
import type { Refund } from "@/features/ops-money/types";
import { formatPesewasWhole, toPesewas } from "@/lib/format/money";

import type { CustomerAddress, CustomerDetail } from "./types";

/**
 * Pure derivations for the customer profile (wireframes 33/32). Everything is
 * computed from the customer's orders (+ refunds) so the page works before
 * the richer customer serializer lands; API-provided fields win when present.
 */

const PAID = new Set(["success", "succeeded", "paid", "completed"]);

export interface Lifetime {
  orders: number;
  /** Pesewas: money that went into held/released orders. */
  spent: number;
  held: number;
  refunded: number;
  cancelledByBuyer: number;
  /** 0–1 */
  cancelRate: number;
}

export function lifetime(customer: CustomerDetail, orders: AdminOrder[], refunds: Refund[]): Lifetime {
  const spentFromOrders = orders
    .filter((o) => o.escrow_state === "held" || o.escrow_state === "released")
    .reduce((n, o) => n + toPesewas(o.total_amount), 0);
  const refunded =
    customer.refunded_total != null
      ? toPesewas(customer.refunded_total)
      : refunds.filter((r) => r.status === "completed").reduce((n, r) => n + toPesewas(r.amount), 0);
  const cancelled =
    customer.cancelled_by_buyer ??
    orders.filter((o) => o.status === "cancelled" && !/campaign|moq|failed|staff/i.test(o.cancel_reason ?? "")).length;
  const count = customer.order_count || orders.length;
  return {
    orders: count,
    spent: toPesewas(customer.lifetime_value) || spentFromOrders,
    held: toPesewas(customer.held_funds),
    refunded,
    cancelledByBuyer: cancelled,
    cancelRate: count > 0 ? cancelled / count : 0,
  };
}

export function badges(customer: CustomerDetail): { label: string; tone: "good" | "info" | "neutral" | "bad" }[] {
  const out: { label: string; tone: "good" | "info" | "neutral" | "bad" }[] = [];
  if (customer.is_suspended) out.push({ label: "Suspended", tone: "bad" });
  if ((customer.order_count ?? 0) >= 2) out.push({ label: "Repeat buyer", tone: "good" });
  if (customer.referred_count) out.push({ label: `Referred ${customer.referred_count}`, tone: "info" });
  if (customer.phone_verified) out.push({ label: "Verified number", tone: "neutral" });
  return out;
}

export interface ActivityItem {
  at: string;
  text: string;
}

const when = (iso: string) => format(parseISO(iso), "d MMM, HH:mm");

/** "Joined campaign #2041 · 2 units - 11 Sep, 14:02", newest first. */
export function activity(customer: CustomerDetail, orders: AdminOrder[], refunds: Refund[], limit = 8): ActivityItem[] {
  const items: ActivityItem[] = [];
  for (const o of orders) {
    const code = o.campaign_code ? `#${o.campaign_code.replace(/^CMP-/i, "")}` : (o.campaign_title ?? "a campaign");
    items.push({ at: o.created_at, text: `Joined campaign ${code} · ${o.quantity} unit${o.quantity === 1 ? "" : "s"} - ${when(o.created_at)}` });
    for (const p of o.payments) {
      if (!PAID.has(String(p.status)) || !p.paid_at) continue;
      const via = p.provider || (p.channel ? String(p.channel).replace(/_/g, " ") : "");
      items.push({ at: p.paid_at, text: `Payment ₵${formatPesewasWhole(toPesewas(p.amount))} held${via ? ` · ${via}` : ""} - ${when(p.paid_at)}` });
    }
  }
  for (const r of refunds) {
    if (r.status === "completed" && r.completed_at) {
      items.push({ at: r.completed_at, text: `Refund ₵${formatPesewasWhole(toPesewas(r.amount))} paid for ${r.order_code} - ${when(r.completed_at)}` });
    } else if (r.status === "failed") {
      items.push({ at: r.created_at, text: `Refund for ${r.order_code} failed${r.failure_reason ? `: ${r.failure_reason}` : ""} - ${when(r.created_at)}` });
    }
  }
  items.sort((a, b) => b.at.localeCompare(a.at));
  const out = items.slice(0, Math.max(0, limit - 1));
  out.push({ at: customer.created_at, text: `Account created - ${format(parseISO(customer.created_at), "d MMM yyyy")}` });
  return out;
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Addresses from the API, else the distinct ship-to snapshots on their orders (newest = default). */
export function addresses(customer: CustomerDetail, orders: AdminOrder[]): CustomerAddress[] {
  if (customer.addresses?.length) return customer.addresses;
  const seen = new Set<string>();
  const out: CustomerAddress[] = [];
  const sorted = [...orders].sort((a, b) => b.created_at.localeCompare(a.created_at));
  for (const o of sorted) {
    const s = o.ship_to_snapshot;
    if (!s) continue;
    const line1 = str(s.line1) || str(s.address_line1) || str(s.street) || str(s.address);
    if (!line1) continue;
    const area = str(s.area) || str(s.neighbourhood) || str(s.suburb);
    const city = str(s.city) || str(s.region);
    const key = `${line1}|${area}|${city}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      line1,
      line2: str(s.line2) || str(s.address_line2) || undefined,
      area: area || undefined,
      city: city || undefined,
      is_default: out.length === 0,
      delivery_fee: o.delivery_fee ?? null,
      contact_phone: str(s.phone) || str(s.contact_phone) || null,
    });
    if (out.length >= 3) break;
  }
  return out;
}

/** "MTN MoMo · 055 210 9043" - API field, else the latest successful payment's provider. */
export function payMethod(customer: CustomerDetail, orders: AdminOrder[]): { provider: string; number: string | null } | null {
  if (customer.pay_method) return { provider: customer.pay_method.provider, number: customer.pay_method.number ?? null };
  const latest = orders
    .flatMap((o) => o.payments)
    .filter((p) => PAID.has(String(p.status)))
    .sort((a, b) => (b.paid_at ?? b.created_at).localeCompare(a.paid_at ?? a.created_at))[0];
  if (!latest) return null;
  const provider = latest.provider || String(latest.channel ?? "").replace(/_/g, " ");
  return provider ? { provider, number: null } : null;
}

export function failedPayments(orders: AdminOrder[]): number {
  return orders.flatMap((o) => o.payments).filter((p) => /fail|declin|abandon/i.test(String(p.status))).length;
}
