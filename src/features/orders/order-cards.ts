import { currentBand, dayMonth, tierBands } from "@/features/shop/campaign-math";
import type { ShopCampaign } from "@/features/shop/types";

import type { CancelFacts } from "./components/cancel-sheet";
import { isFailedCampaign, orderGroup, orderPill, trackingStages, type OrderGroup, type OrderX, type Step, type Tone, type TrackingX } from "./order-view";

/** What one row / card on "My orders" needs - built on the server, rendered on the client. */
export interface OrderCardVM {
  id: string;
  code: string;
  title: string;
  image: string | null;
  meta: string;
  metaMobile: string;
  pill: { label: string; tone: Tone };
  group: OrderGroup;
  failed: boolean;
  canCancel: boolean;
  progress: { committed: number; target: number; deadline: string | null; tone: "good" | "warn" } | null;
  eta: string | null;
  stages: Step[] | null;
  shipLine: string | null;
  refundLine: string | null;
  cancel: CancelFacts | null;
}

const money = (n: number) => `₵${Math.round(n).toLocaleString("en-GH")}`;

export function payTarget(o: OrderX): string {
  const m = (o.payment?.method ?? "").toLowerCase();
  if (m === "card" || m === "saved_card" || o.payment?.card_last4) return "your card";
  if (m === "transfer") return "your bank";
  return "MoMo";
}

export function cancelFacts(o: OrderX, c: ShopCampaign | null, refundDays: { min: number; max: number }): CancelFacts {
  const bands = c ? tierBands(c) : [];
  const band = c ? currentBand(c) : null;
  const next = bands.find((b) => b.state === "upcoming");
  return {
    orderId: o.id,
    code: o.code,
    amount: Number(o.total_amount),
    destination: payTarget(o),
    toCredit: Math.min(Number(o.total_amount), Number(o.wallet_applied ?? 0) || 0),
    allowWallet: Boolean(o.refund_wallet_option),
    refundDays,
    moqTarget: c?.moq_target ?? o.campaign_progress?.target ?? null,
    // The price released is the one this buyer locked; "still current" compares with the campaign now.
    tier: band ? { name: o.tier_label?.match(/tier\s*\d+/i)?.[0].replace(/^t/, "T") ?? `Tier ${bands.indexOf(band) + 1}`, price: Number(o.unit_price_locked), unitsToNext: next?.unitsToUnlock ?? null } : null,
  };
}

export function orderCard(o: OrderX, ctx: { campaign: ShopCampaign | null; tracking: TrackingX | null; refundDays: { min: number; max: number }; now: Date }): OrderCardVM {
  const c = ctx.campaign;
  const group = orderGroup(o);
  const failed = isFailedCampaign(o);
  const total = Number(o.total_amount);
  const committed = o.campaign_progress?.committed ?? c?.committed_units ?? null;
  const target = o.campaign_progress?.target ?? c?.moq_target ?? null;
  const deadline = o.campaign_progress?.deadline ?? c?.deadline ?? null;
  const canCancel = o.status === "awaiting_moq" && o.escrow_state === "held" && (!o.can_cancel_until || Date.parse(o.can_cancel_until) > ctx.now.getTime());
  const eta = o.estimated_delivery?.to ?? ctx.tracking?.delivery_estimate?.to ?? ctx.tracking?.eta ?? null;
  const tier = o.tier_label?.match(/tier\s*\d+/i)?.[0].replace(/^t/, "T") ?? null;
  const ref = o.shipment?.code ?? ctx.tracking?.shipment_code ?? null;

  const amountWord = group === "refunds" ? (o.escrow_state === "refunded" || o.refund?.status === "completed" ? "refunded" : "refunding") : o.status === "awaiting_moq" ? "held" : "";
  const meta = [o.code, `qty ${o.quantity}`, o.status === "awaiting_moq" && tier ? `${tier} locked` : null, `${money(total)}${amountWord ? ` ${amountWord}` : ""}`, o.status === "in_transit" ? ref : null, group === "refunds" && o.refund?.sla_due_at && amountWord === "refunding" ? `expected by ${dayMonth(o.refund.sla_due_at)}` : null]
    .filter(Boolean)
    .join(" · ");
  const metaMobile = [`Qty ${o.quantity}`, `GHS ${Math.round(total).toLocaleString("en-GH")}${amountWord ? ` ${amountWord}` : ""}`, o.status === "in_transit" ? ref : null].filter(Boolean).join(" · ");

  let stages: Step[] | null = null;
  let shipLine: string | null = null;
  if (o.status === "in_transit" && ctx.tracking) {
    const t = trackingStages(ctx.tracking);
    stages = t.stages;
    const cur = t.stages[t.current];
    shipLine = [cur ? (cur.key === "customs" ? "Clearing customs" : cur.label) : null, eta ? `est. delivery ${dayMonth(eta)}` : null].filter(Boolean).join(" · ");
  }
  let refundLine: string | null = null;
  if (group === "refunds") {
    const by = o.refund?.sla_due_at ? ` by ${dayMonth(o.refund.sla_due_at)}` : "";
    const to = payTarget(o);
    refundLine = failed && committed !== null && target !== null
      ? `Reached ${committed} / ${target}${deadline ? ` by ${dayMonth(deadline)}` : ""} · refund to ${to}${by}`
      : o.refund?.status === "completed" || o.escrow_state === "refunded"
        ? `Refunded to ${to}${o.refund?.completed_at ? ` on ${dayMonth(o.refund.completed_at)}` : ""}`
        : `Refund to ${to}${by}`;
  }

  return {
    id: o.id,
    code: o.code,
    title: o.campaign_title,
    image: o.image_url ?? o.campaign_summary?.image_url ?? c?.images[0]?.url ?? null,
    meta,
    metaMobile,
    pill: orderPill(o),
    group,
    failed,
    canCancel,
    progress: (o.status === "awaiting_moq" || o.status === "ordered") && committed !== null && target !== null ? { committed, target, deadline, tone: committed / Math.max(1, target) >= 0.75 ? "good" : "warn" } : null,
    eta,
    stages,
    shipLine,
    refundLine,
    cancel: canCancel ? cancelFacts(o, c, ctx.refundDays) : null,
  };
}
