import type { PillTone } from "@/styles/tokens";

import type { AdminOrder, Payment, PaymentChannel } from "./types";

/**
 * Staff-facing presentation for orders - the short labels the master list,
 * participants table, global search and order detail share. Customer-facing
 * copy lives in features/orders/format.ts and stays friendlier.
 */

export interface PillMeta {
  label: string;
  tone: PillTone;
}

const STAGE_SHORT: Record<string, string> = {
  dispatched: "Dispatched",
  in_transit: "In transit",
  customs: "Customs",
  warehouse: "Warehouse",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
};

type OrderPillInput = Pick<
  AdminOrder,
  "status" | "escrow_state" | "po_code" | "shipment_stage" | "shipment_location" | "refund_status"
>;

/** "Awaiting MOQ" · "Ordered · PO-0488" · "Customs · Tema" · "Refund pending". */
export function adminOrderPill(order: OrderPillInput): PillMeta {
  switch (order.status) {
    case "awaiting_moq":
      return order.escrow_state === "pending"
        ? { label: "Payment pending", tone: "warn" }
        : { label: "Awaiting MOQ", tone: "warn" };
    case "ordered":
      return { label: order.po_code ? `Ordered · ${order.po_code}` : "Ordered", tone: "good" };
    case "in_transit": {
      const stage = order.shipment_stage ? (STAGE_SHORT[order.shipment_stage] ?? "In transit") : "In transit";
      return { label: order.shipment_location ? `${stage} · ${order.shipment_location}` : stage, tone: "info" };
    }
    case "delivered":
      return { label: "Delivered", tone: "good" };
    case "cancelled":
      if (order.refund_status && order.refund_status !== "completed") {
        return { label: order.refund_status === "failed" ? "Refund failed" : "Refund pending", tone: "bad" };
      }
      if (order.refund_status === "completed" || order.escrow_state === "refunded") {
        return { label: "Refunded", tone: "neutral" };
      }
      return { label: "Cancelled", tone: "bad" };
    default:
      return { label: String(order.status).replace(/_/g, " "), tone: "neutral" };
  }
}

export type NextActionTone = "ink" | "accent" | "danger";

export interface NextAction {
  label: string;
  href: string;
  tone: NextActionTone;
}

/**
 * What a staff member should do next with an order, for the master list's
 * NEXT ACTION column. The backend may send `next_action`; otherwise the rule
 * below derives it from status, escrow and shipment position.
 */
export function nextAction(order: AdminOrder): NextAction | null {
  const detail = `/ops/orders/${order.id}`;

  if (order.next_action?.label) {
    return { label: order.next_action.label, href: detail, tone: "accent" };
  }
  if (order.is_held) return { label: "Release hold", href: `${detail}?action=hold`, tone: "ink" };

  switch (order.status) {
    case "awaiting_moq":
      return order.escrow_state === "pending"
        ? { label: "Record payment", href: `${detail}?action=record-payment`, tone: "accent" }
        : { label: "Hold", href: `${detail}?action=hold`, tone: "ink" };
    case "ordered":
      return {
        label: "Chase supplier",
        href: order.purchase_order_id
          ? `/ops/fulfillment/purchase-orders/${order.purchase_order_id}`
          : `/ops/fulfillment?search=${encodeURIComponent(order.campaign_code ?? "")}`,
        tone: "accent",
      };
    case "in_transit":
      if (!order.shipment_id) return null;
      return order.shipment_stage === "customs" || order.shipment_stage === "warehouse" || !order.shipment_stage
        ? {
            label: "Book last mile",
            href: `/ops/fulfillment/shipments/${order.shipment_id}?action=last-mile`,
            tone: "accent",
          }
        : { label: "Track shipment", href: `/ops/fulfillment/shipments/${order.shipment_id}`, tone: "accent" };
    case "cancelled":
      if (order.refund_status && order.refund_status !== "completed") {
        return {
          label: order.refund_status === "failed" ? "Resolve refund" : "Approve refund",
          href: order.refund_id ? `/ops/money/refunds/${order.refund_id}` : "/ops/money",
          tone: "danger",
        };
      }
      return null;
    default:
      return null;
  }
}

const CHANNEL_SHORT: Record<PaymentChannel, string> = {
  mobile_money: "MoMo",
  bank: "Bank",
  card_hosted: "Card",
  wallet: "Wallet",
};

const CHANNEL_LONG: Record<PaymentChannel, string> = {
  mobile_money: "Mobile money",
  bank: "Bank transfer",
  card_hosted: "Card",
  wallet: "Wallet credit",
};

/** The payment that best represents the order: latest succeeded, else latest. */
export function primaryPayment(payments: Payment[]): Payment | null {
  if (payments.length === 0) return null;
  const sorted = [...payments].sort((a, b) => b.created_at.localeCompare(a.created_at));
  return sorted.find((p) => p.status === "succeeded") ?? sorted[0] ?? null;
}

/** "MTN MoMo" when the backend names the network, else "Mobile money". */
export function paymentMethodLabel(payment: Payment | null): string {
  if (!payment) return "-";
  return payment.provider || CHANNEL_LONG[payment.channel] || payment.channel;
}

/** The reference staff quote to a buyer: the network's own, else Paystack's. */
export function paymentReference(payment: Payment | null): string | null {
  if (!payment) return null;
  return payment.provider_reference || payment.paystack_reference || null;
}

/** Participants METHOD / REF cell: "MoMo · MM-8841", "Visa · 4291", "Bank · pending". */
export function methodRefLabel(payment: Payment | null): string {
  if (!payment) return "-";
  const method = payment.card_last4
    ? payment.provider || "Card"
    : payment.provider?.replace(/^MTN |^Telecel |^AT /, "") || CHANNEL_SHORT[payment.channel] || payment.channel;
  if (payment.status === "failed") return `${method} · failed`;
  if (payment.status === "pending" || payment.status === "confirming") return `${method} · pending`;
  if (payment.card_last4) return `${method} · ${payment.card_last4}`;
  const ref = paymentReference(payment);
  // MoMo refs look like MM-8841-2Q7; the table shows the first two groups.
  const short = ref ? ref.split("-").slice(0, 2).join("-").slice(0, 12) : null;
  return short ? `${method} · ${short}` : method;
}

/** Participants STATUS pill, from escrow first, then the latest payment attempt. */
export function paymentPill(order: Pick<AdminOrder, "escrow_state" | "payments" | "status">): PillMeta {
  if (order.escrow_state === "refunded") return { label: "Refunded", tone: "neutral" };
  if (order.escrow_state === "held" || order.escrow_state === "released") return { label: "Paid", tone: "good" };
  const latest = [...order.payments].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  if (latest?.status === "failed") return { label: "Payment failed", tone: "bad" };
  if (latest) return { label: "Confirming", tone: "warn" };
  return { label: "Unpaid", tone: "neutral" };
}

/** Escrow wording for the order detail Payment card. */
export function escrowStateLabel(state: AdminOrder["escrow_state"]): { label: string; className: string } {
  switch (state) {
    case "held":
      return { label: "Held in escrow", className: "text-signal-urgent" };
    case "released":
      return { label: "Released to operations", className: "text-signal-good" };
    case "refunded":
      return { label: "Refunded", className: "text-secondary-text" };
    case "pending":
      return { label: "Awaiting payment", className: "text-signal-warn" };
    default:
      return { label: "-", className: "text-secondary-text" };
  }
}

/** Hold reasons offered in the hold dialog. Sent as text; the code is for reporting. */
export const HOLD_REASONS = [
  { value: "address_unconfirmed", label: "Address unconfirmed" },
  { value: "buyer_request", label: "Buyer asked to wait" },
  { value: "payment_review", label: "Payment under review" },
  { value: "stock_issue", label: "Stock or quality issue" },
  { value: "other", label: "Other" },
] as const;

export type HoldReasonCode = (typeof HOLD_REASONS)[number]["value"];

/** Friendly event names for the order Activity table. */
export function eventLabel(type: string, description?: string): string {
  if (description) return description;
  const map: Record<string, string> = {
    created: "Order placed",
    payment_held: "Payment received · funds held",
    moq_reached: "Group target reached",
    held: "Put on hold",
    unheld: "Hold released",
    manual_payment: "Manual payment recorded",
  };
  return map[type] ?? type.replace(/_/g, " ");
}

/** "Delivery - Accra" from the address snapshot. */
export function deliveryPlace(ship: Record<string, unknown> | null | undefined): string | null {
  if (!ship) return null;
  const pick = (key: string) => (typeof ship[key] === "string" && ship[key] ? String(ship[key]) : null);
  return pick("city") ?? pick("region") ?? pick("area");
}

/** Address lines for the Buyer card, most specific first. */
export function addressLines(ship: Record<string, unknown> | null | undefined): string[] {
  if (!ship) return [];
  const pick = (key: string) => (typeof ship[key] === "string" && ship[key] ? String(ship[key]).trim() : "");
  const first = pick("line1") || pick("address") || pick("street");
  const second = [pick("area"), pick("city")].filter(Boolean).join(", ");
  return [first, pick("line2"), second].filter(Boolean);
}
