import { dayMonth, ghanaTime } from "@/features/shop/campaign-math";
import type { ShopCampaign } from "@/features/shop/types";

import type { CustomerOrder, OrderTracking } from "./types";

/**
 * Pure rules behind the buyer's order screens: tab groups, status pills,
 * timelines (order, refund, shipment) and header totals. Uses the backend's
 * richer fields when present (docs/API-GAPS-ACCOUNT-ORDERS.md A2–A5) and
 * derives the same steps from status + campaign + tracking otherwise.
 * Never names the supplier or a PO (D6).
 */

export type Tone = "good" | "warn" | "bad" | "info" | "neutral";
export type OrderGroup = "open" | "in_transit" | "completed" | "refunds";
export const ORDER_GROUPS: Array<{ key: OrderGroup; label: string }> = [
  { key: "open", label: "Open" },
  { key: "in_transit", label: "In transit" },
  { key: "completed", label: "Completed" },
  { key: "refunds", label: "Refunds" },
];

export interface OrderRefund {
  code: string;
  status: "queued" | "processing" | "completed" | "failed";
  amount?: string;
  destination_method?: string | null;
  destination_provider?: string | null;
  destination_masked?: string | null;
  reason?: "buyer_cancelled" | "campaign_failed" | "staff" | null;
  created_at?: string | null;
  sla_due_at?: string | null;
  /** Backend name for the due date (A4); normalised into sla_due_at. */
  expected_by?: string | null;
  completed_at?: string | null;
  id?: string;
  /** Refund tracker: Requested -> Sent -> Received, plus the reference to quote. */
  requested_at?: string | null;
  sent_at?: string | null;
  held_for_review?: boolean;
  reference?: string | null;
}

export interface Step {
  key: string;
  label: string;
  date: string | null;
  estimated?: boolean;
  detail?: string | null;
  /** Tracking stages: "Shanghai → Tema", "Spintex" (A5). */
  place?: string | null;
  state: "done" | "current" | "upcoming" | "failed";
}

/** CustomerOrder plus the optional A2/A3/S11 fields. */
export type OrderX = CustomerOrder & {
  status_label?: string | null;
  image_url?: string | null;
  /** Credit used on this order (checkout + pricier-address top-ups); a cancel returns it to the wallet. */
  wallet_applied?: string | null;
  campaign_progress?: { committed: number; target: number; deadline?: string | null } | null;
  /** The backend's `campaign_card` (A2), normalised to this name. */
  campaign_summary?: { id: string; image_url?: string | null; moq_target: number; committed_units: number; deadline: string; status: string; closed_at?: string | null; units_to_next_tier?: number | null } | null;
  shipment?: { code: string; stage_label?: string | null } | null;
  estimated_delivery?: { from: string; to: string } | null;
  refund?: OrderRefund | null;
  can_cancel_until?: string | null;
  cancelled_at?: string | null;
  cancelled_by?: "buyer" | "campaign_failed" | "staff" | null;
  cancel_reason?: string | null;
  timeline?: Step[] | null;
  events?: Array<{ at: string; text: string; reference?: string | null }> | null;
  status_note?: string | null;
  ship_to?: { name?: string; phone?: string; line1?: string; area?: string; city?: string; region?: string } | null;
  ship_to_summary?: string | null;
  payment?: { method?: string | null; provider?: string | null; masked_number?: string | null; card_last4?: string | null; reference?: string | null; paid_at?: string | null } | null;
};

/* ───────── Normalising the API (A2/A4 names) ───────── */

type RawStep = Omit<Step, "key"> & { key?: string; stage?: string };
type RawOrder = Omit<OrderX, "timeline" | "campaign_summary"> & { timeline?: RawStep[] | null; campaign_card?: OrderX["campaign_summary"]; campaign_summary?: OrderX["campaign_summary"] };

export function normalizeRefund<T extends OrderRefund>(r: T): T;
export function normalizeRefund<T extends OrderRefund>(r: T | null | undefined): T | null;
export function normalizeRefund<T extends OrderRefund>(r: T | null | undefined): T | null {
  return r ? { ...r, sla_due_at: r.sla_due_at ?? r.expected_by ?? null } : null;
}

/** Map backend names onto the screens' (campaign_card → campaign_summary, timeline stage → key, expected_by → sla_due_at). */
export function normalizeOrder(o: RawOrder): OrderX {
  const { campaign_card, timeline, ...rest } = o;
  return {
    ...rest,
    campaign_summary: o.campaign_summary ?? campaign_card ?? null,
    timeline: timeline?.map((t, i) => ({ ...t, key: t.key ?? t.stage ?? `step-${i}` })) ?? null,
    refund: normalizeRefund(o.refund),
  };
}

/* ───────── Dates ───────── */

export const shortDate = (iso: string | null | undefined) => (iso ? dayMonth(iso) : "");
/** "14 Aug 10:22" (Ghana time). */
export const dateTime = (iso: string | null | undefined) => (iso ? `${shortDate(iso)} ${ghanaTime(iso)}` : "");
/** "20–22 Sep" / "30 Sep – 2 Oct". */
export function dateRange(from: string | null | undefined, to: string | null | undefined): string {
  if (!from && !to) return "";
  if (!from || !to) return shortDate(from ?? to);
  const [a, b] = [shortDate(from), shortDate(to)];
  const [da, ma] = a.split(" ");
  if (ma === b.split(" ")[1]) return `${da}–${b}`;
  return `${shortDate(from)} – ${shortDate(to)}`;
}

/* ───────── Groups, pills, totals ───────── */

export function isFailedCampaign(o: OrderX): boolean {
  return o.cancelled_by === "campaign_failed" || o.refund?.reason === "campaign_failed";
}

export function orderGroup(o: OrderX): OrderGroup {
  if (o.status === "cancelled" || o.escrow_state === "refunded" || o.refund) return "refunds";
  if (o.status === "delivered") return "completed";
  if (o.status === "in_transit") return "in_transit";
  return "open";
}

export function groupCounts(orders: OrderX[]): Record<OrderGroup, number> {
  const out: Record<OrderGroup, number> = { open: 0, in_transit: 0, completed: 0, refunds: 0 };
  for (const o of orders) out[orderGroup(o)] += 1;
  return out;
}

/** Money still held for the buyer (open, paid, not yet released or refunded). */
export function heldTotal(orders: OrderX[]): { amount: number; campaigns: number } {
  const held = orders.filter((o) => o.escrow_state === "held" && o.status !== "cancelled");
  return { amount: held.reduce((n, o) => n + Number(o.total_amount), 0), campaigns: new Set(held.map((o) => o.campaign)).size };
}

export function orderPill(o: OrderX): { label: string; tone: Tone } {
  const refundDone = o.refund?.status === "completed" || o.escrow_state === "refunded";
  if (o.status === "cancelled" || o.refund) {
    const tail = refundDone ? "refunded" : "refund pending";
    return { label: `${isFailedCampaign(o) ? "Campaign failed" : "Cancelled"} · ${tail}`, tone: refundDone ? "neutral" : "bad" };
  }
  if (o.status_label) {
    const tone: Tone = o.status === "awaiting_moq" ? "warn" : o.status === "ordered" || o.status === "delivered" ? "good" : "info";
    return { label: o.status_label, tone };
  }
  switch (o.status) {
    case "awaiting_moq":
      return { label: "Awaiting MOQ", tone: "warn" };
    case "ordered":
      return { label: "MOQ reached · ordered", tone: "good" };
    case "in_transit":
      return { label: o.shipment?.stage_label ? `Shipped · ${o.shipment.stage_label.toLowerCase()}` : "In transit", tone: "info" };
    case "delivered":
      return { label: "Delivered", tone: "good" };
    default:
      return { label: "Order", tone: "neutral" };
  }
}

/* ───────── Order timeline (5 steps) ───────── */

const ORDER_INDEX: Record<string, number> = { awaiting_moq: 0, ordered: 2, in_transit: 3, delivered: 4 };

export function orderTimeline(o: OrderX, ctx: { campaign?: Pick<ShopCampaign, "committed_units" | "moq_target" | "target_met_at"> | null; tracking?: OrderTracking | null } = {}): Step[] {
  if (o.timeline?.length) return o.timeline;
  const idx = ORDER_INDEX[o.status] ?? 0;
  const delivered = o.status === "delivered";
  const state = (i: number): Step["state"] => (i < idx || (delivered && i === idx) ? "done" : i === idx ? "current" : "upcoming");
  const dispatched = ctx.tracking?.events.find((e) => e.to_stage === "dispatched" || e.to_stage === "in_transit")?.stage_date ?? null;
  const moqAt = ctx.campaign?.target_met_at ?? null;
  const c = ctx.campaign;
  const where = o.ship_to?.area || o.ship_to?.city || null;
  return [
    { key: "pending_moq", label: "Pending MOQ", date: o.created_at, state: state(0), detail: `Joined ${shortDate(o.created_at)}` },
    { key: "moq_reached", label: "MOQ reached", date: moqAt, state: state(1), detail: c && idx >= 1 ? `${c.committed_units} / ${c.moq_target}` : null },
    { key: "ordered", label: "Ordered from supplier", date: null, state: state(2), detail: idx >= 2 ? "Supplier order placed" : null },
    { key: "shipped", label: o.status === "in_transit" && ctx.tracking?.stage === "customs" ? "Shipped · customs" : "Shipped", date: dispatched, state: state(3), detail: o.shipment?.stage_label ?? null },
    {
      key: "delivered",
      label: "Delivered",
      date: delivered ? null : (o.estimated_delivery?.to ?? ctx.tracking?.eta ?? null),
      estimated: !delivered,
      state: state(4),
      detail: where ? (delivered ? where : `Estimated ${shortDate(o.estimated_delivery?.to ?? ctx.tracking?.eta)} · ${where}`.replace("Estimated  · ", "")) : null,
    },
  ];
}

/* ───────── Refund timeline ───────── */

export function refundSteps(o: OrderX, refund: OrderRefund | null | undefined, campaign?: Pick<ShopCampaign, "committed_units" | "moq_target" | "deadline"> & { closed_at?: string | null } | null): Step[] {
  const to = refund?.destination_masked ? `${refund.destination_provider ? `${refund.destination_provider} ` : ""}${refund.destination_masked}` : null;
  const status = refund?.status ?? (o.escrow_state === "refunded" ? "completed" : "queued");
  const done = status === "completed";
  const failed = status === "failed";
  const middle: Step = {
    key: "refund",
    label: failed ? "Refund needs attention" : status === "processing" ? "Refund processing" : done ? "Refund sent" : "Refund pending",
    date: refund?.created_at ?? null,
    detail: [refund?.created_at ? `Queued ${shortDate(refund.created_at)}` : null, to].filter(Boolean).join(" · ") || null,
    state: failed ? "failed" : done ? "done" : "current",
  };
  const last: Step = { key: "refunded", label: "Refunded", date: refund?.completed_at ?? null, detail: done ? (refund?.code ? `Reference ${refund.code}` : null) : "You’ll get an SMS with the reference", state: done ? "done" : "upcoming" };
  if (isFailedCampaign(o)) {
    const closed = campaign?.closed_at ?? campaign?.deadline ?? o.cancelled_at ?? null;
    return [
      { key: "pending_moq", label: "Pending MOQ", date: o.created_at, detail: `Joined ${shortDate(o.created_at)} · GHS ${Number(o.total_amount).toLocaleString("en-GH")} held`, state: "done" },
      { key: "failed", label: "Cancelled - MOQ missed", date: closed, detail: [dateTime(closed).replace(" ", ", "), campaign ? `closed at ${campaign.committed_units} / ${campaign.moq_target} units` : null].filter(Boolean).join(" · ") || null, state: "failed" },
      middle,
      last,
    ];
  }
  return [
    { key: "cancelled", label: "Cancelled by you", date: o.cancelled_at ?? refund?.created_at ?? null, detail: dateTime(o.cancelled_at ?? refund?.created_at) || null, state: "done" },
    { ...middle, label: failed ? middle.label : done ? "Refund sent" : "Refund processing", detail: done || failed ? middle.detail : refund?.sla_due_at ? `expected by ${shortDate(refund.sla_due_at)}` : null },
    last,
  ];
}

/* ───────── Shipment stages (5) ───────── */

const TRACK_INDEX: Record<string, number> = { dispatched: 0, in_transit: 1, customs: 2, warehouse: 3, out_for_delivery: 3, delivered: 4 };
const TRACK_LABELS = ["Left factory", "Sea freight", "Customs · Tema", "Accra warehouse", "Delivered"];

export type TrackingX = OrderTracking & {
  stages?: Step[] | null;
  delivery_estimate?: { from: string; to: string } | null;
  last_update_at?: string | null;
  batch_units?: number | null;
  updates?: Array<{ at: string; text: string }> | null;
  buyer_note?: string | null;
  delay_note?: string | null;
};

export function trackingStages(t: TrackingX): { stages: Step[]; current: number } {
  if (t.stages?.length) {
    const current = Math.max(0, t.stages.findIndex((s) => s.state === "current"));
    return { stages: t.stages, current };
  }
  const idx = t.stage ? (TRACK_INDEX[t.stage] ?? 0) : -1;
  const delivered = t.stage === "delivered";
  const dateOf = (i: number) => t.events.filter((e) => (TRACK_INDEX[e.to_stage] ?? -1) === i).map((e) => e.stage_date).find(Boolean) ?? null;
  const stages = TRACK_LABELS.map((label, i): Step => {
    const state: Step["state"] = i < idx || (delivered && i === idx) ? "done" : i === idx ? "current" : "upcoming";
    const date = dateOf(i) ?? (i === 4 ? (t.delivery_estimate?.to ?? t.eta) : null);
    return { key: ["factory", "sea", "customs", "warehouse", "delivered"][i] as string, label, date, estimated: state === "upcoming" && Boolean(date), state };
  });
  return { stages, current: Math.max(0, idx) };
}

/* ───────── Event log (fallback until A2 `events`) ───────── */

const STAGE_TEXT: Record<string, string> = {
  dispatched: "Left the factory",
  in_transit: "Container departed for Tema",
  customs: "Arrived at Tema, clearing customs",
  warehouse: "Arrived at our Accra warehouse",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
};

export function orderEvents(o: OrderX, tracking: TrackingX | null, refund: OrderRefund | null): Array<{ at: string; text: string; reference: string | null }> {
  if (o.events?.length) return o.events.map((e) => ({ at: e.at, text: e.text, reference: e.reference ?? null }));
  const out: Array<{ at: string; text: string; reference: string | null }> = [
    { at: o.payment?.paid_at ?? o.created_at, text: `Pre-order placed · GHS ${Math.round(Number(o.total_amount)).toLocaleString("en-GH")} held`, reference: o.payment?.reference ?? o.code },
  ];
  for (const u of tracking?.updates ?? []) out.push({ at: u.at, text: u.text, reference: tracking?.shipment_code ?? null });
  if (!tracking?.updates?.length) {
    for (const e of tracking?.events ?? []) if (e.stage_date) out.push({ at: e.stage_date, text: STAGE_TEXT[e.to_stage] ?? e.to_stage.replace(/_/g, " "), reference: tracking?.shipment_code ?? null });
  }
  if (o.cancelled_at) out.push({ at: o.cancelled_at, text: isFailedCampaign(o) ? "Campaign closed below target · order cancelled" : "Cancelled by you", reference: null });
  if (refund?.created_at) out.push({ at: refund.created_at, text: "Refund queued", reference: refund.code });
  if (refund?.completed_at) out.push({ at: refund.completed_at, text: "Refund sent", reference: refund.code });
  return out.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

/* ───────── Changing to a pricier address (A11: 402 fee_difference) ───────── */

export type PayWith = "momo" | "card" | "saved_card" | "transfer";

export interface FeeDifference {
  /** The full extra delivery cost. */
  amount: number;
  /** Credit the backend will use first. */
  walletApplied: number;
  /** What's left to pay by MoMo or card. */
  amountDue: number;
  newFee: number | null;
  /** The new address is held until then (30 minutes). */
  expiresAt: string | null;
  payWith: PayWith[];
}

const money = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

export function readFeeDifference(body: unknown): FeeDifference {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const amount = money(b.amount);
  const walletApplied = money(b.wallet_applied);
  const due = b.amount_due !== undefined ? money(b.amount_due) : Math.max(0, amount - walletApplied);
  const allowed = Array.isArray(b.pay_with) ? b.pay_with.filter((m): m is PayWith => m === "momo" || m === "card" || m === "saved_card" || m === "transfer") : [];
  return {
    amount,
    walletApplied,
    amountDue: due,
    newFee: b.new_delivery_fee !== undefined && b.new_delivery_fee !== null ? money(b.new_delivery_fee) : null,
    expiresAt: typeof b.pending_expires_at === "string" ? b.pending_expires_at : null,
    payWith: allowed.length ? allowed : ["momo", "card"],
  };
}

/** Toast after an address change went through. */
export function addressChangedMessage(data: unknown): string {
  const d = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const used = money(d.wallet_used);
  const credited = money(d.wallet_credited);
  const ghs = (n: number) => `₵${n.toLocaleString("en-GH", { maximumFractionDigits: 2 })}`;
  if (used > 0) return `Address changed. ${ghs(used)} paid from your credit.`;
  if (credited > 0) return `Address changed. ${ghs(credited)} added to your credit.`;
  return "Address changed.";
}
