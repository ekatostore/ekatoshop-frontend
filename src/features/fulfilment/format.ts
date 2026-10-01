import type { POStage, ShipmentStage } from "./types";

type Tone = "good" | "warn" | "bad" | "neutral" | "info";

export const PO_STAGES: { value: POStage; label: string }[] = [
  { value: "issued", label: "Issued" },
  { value: "deposit_sent", label: "Deposit sent" },
  { value: "deposit_confirmed", label: "Deposit confirmed" },
  { value: "in_production", label: "In production" },
  { value: "shipped", label: "Shipped" },
  { value: "received", label: "Received" },
];

export const SHIPMENT_STAGES: { value: ShipmentStage; label: string }[] = [
  { value: "dispatched", label: "Dispatched" },
  { value: "in_transit", label: "In transit" },
  { value: "customs", label: "Customs" },
  { value: "warehouse", label: "Warehouse" },
  { value: "out_for_delivery", label: "Out for delivery" },
  { value: "delivered", label: "Delivered" },
];

function labeler<T extends string>(list: { value: T; label: string }[]) {
  const map = new Map(list.map((item) => [item.value, item.label]));
  return (value: string | null | undefined): string =>
    value ? (map.get(value as T) ?? value.replace(/_/g, " ")) : "-";
}

export const poStageLabel = labeler(PO_STAGES);
export const shipmentStageLabel = labeler(SHIPMENT_STAGES);

/** Stages strictly after the current one - the valid forward targets. */
export function stagesAfter<T extends string>(
  current: T | null | undefined,
  list: { value: T; label: string }[],
): { value: T; label: string }[] {
  const index = list.findIndex((item) => item.value === current);
  return index < 0 ? list : list.slice(index + 1);
}

export function poStageMeta(stage: POStage): { label: string; tone: Tone } {
  const label = poStageLabel(stage);
  if (stage === "received") return { label, tone: "good" };
  if (stage === "issued") return { label, tone: "warn" };
  return { label, tone: "neutral" };
}

export function shipmentStageMeta(stage: ShipmentStage | undefined): { label: string; tone: Tone } {
  const label = shipmentStageLabel(stage);
  if (stage === "delivered") return { label, tone: "good" };
  return { label, tone: "neutral" };
}

/* ───────── Purchase-order board (wireframe 17) ───────── */

const OPEN_BEFORE_SHIP: POStage[] = ["issued", "deposit_sent", "deposit_confirmed", "in_production"];

/** Past its ETA and not yet shipped - the "Overdue vs lead time" count. */
export function isPoOverdue(po: { stage: POStage; eta: string | null }, now: Date = new Date()): boolean {
  if (!po.eta || !OPEN_BEFORE_SHIP.includes(po.stage)) return false;
  return new Date(`${po.eta}T23:59:59`).getTime() < now.getTime();
}

function daysPast(eta: string, now: Date): number {
  return Math.max(1, Math.floor((now.getTime() - new Date(`${eta}T23:59:59`).getTime()) / 86_400_000) + 1);
}

/** STAGE pill: "Deposit sent" · "In production" · "Shipped · BL-77213" · "Overdue 9d" · "Received". */
export function poPill(
  po: { stage: POStage; eta: string | null; shipment_code?: string | null },
  now: Date = new Date(),
): { label: string; tone: "good" | "warn" | "bad" | "info" | "neutral" } {
  if (isPoOverdue(po, now) && po.eta) return { label: `Overdue ${daysPast(po.eta, now)}d`, tone: "bad" };
  switch (po.stage) {
    case "issued":
      return { label: "Awaiting deposit", tone: "warn" };
    case "deposit_sent":
      return { label: "Deposit sent", tone: "warn" };
    case "deposit_confirmed":
    case "in_production":
      return { label: "In production", tone: "info" };
    case "shipped":
      return { label: po.shipment_code ? `Shipped · ${po.shipment_code}` : "Shipped", tone: "info" };
    case "received":
      return { label: "Received", tone: "good" };
    default:
      return { label: poStageLabel(po.stage), tone: "neutral" };
  }
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "6 Sep" - fixed month names (Intl's en-GB now says "Sept", unlike date-fns and the designs). */
function shortDay(d: Date): string {
  return `${d.getDate()} ${MONTHS[d.getMonth()] ?? ""}`;
}

/** ETA cell: "24 Oct" · "past 6 Sep" (red) · "done 2 Sep" (muted). */
export function poEtaCell(
  po: { stage: POStage; eta: string | null; received_at?: string | null },
  now: Date = new Date(),
): { text: string; tone: "ink" | "bad" | "muted" } {
  const fmt = (d: string) => shortDay(new Date(d.length === 10 ? `${d}T12:00:00` : d));
  if (po.stage === "received") {
    const at = po.received_at ?? po.eta;
    return { text: at ? `done ${fmt(at)}` : "done", tone: "muted" };
  }
  if (!po.eta) return { text: "-", tone: "muted" };
  if (isPoOverdue(po, now)) return { text: `past ${fmt(po.eta)}`, tone: "bad" };
  return { text: fmt(po.eta), tone: "ink" };
}

/* ───────── Shipments board (wireframe 20) ───────── */

export const SHIPMENT_STEP_LABEL: Record<ShipmentStage, (s: { mode?: string; dest?: string; warehouse?: string }) => string> = {
  dispatched: () => "Supplier dispatch",
  in_transit: (s) => `In transit - ${s.mode === "air" ? "air" : "sea"}`,
  customs: (s) => (s.dest ? `Customs · ${s.dest}` : "Customs"),
  warehouse: (s) => (s.warehouse ? `Warehouse · ${s.warehouse}` : "Warehouse"),
  out_for_delivery: () => "Out for delivery",
  delivered: () => "Delivered",
};

/** Headline pill on the featured batch - what the batch is doing now. */
export const SHIPMENT_NOW_LABEL: Record<ShipmentStage, string> = {
  dispatched: "Dispatched",
  in_transit: "In transit",
  customs: "Customs clearance",
  warehouse: "At warehouse",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
};

/** STAGE pill in the shipments table. */
export function shipmentPill(s: {
  current_stage?: ShipmentStage;
  exception_flag?: boolean;
  order_count?: number;
  delivered_order_count?: number | null;
}): { label: string; tone: "good" | "warn" | "bad" | "info" | "neutral" } {
  if (s.exception_flag) return { label: s.current_stage === "customs" ? "Held at customs" : "Exception", tone: "bad" };
  if (s.current_stage === "delivered") {
    const done = s.delivered_order_count;
    return { label: done != null && s.order_count ? `Delivered ${done}/${s.order_count}` : "Delivered", tone: "good" };
  }
  const label = s.current_stage ? (SHIPMENT_STAGES.find((x) => x.value === s.current_stage)?.label ?? s.current_stage) : "-";
  return { label, tone: "info" };
}
