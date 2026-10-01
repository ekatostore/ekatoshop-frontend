import type { EscrowState, OrderStatus } from "./types";

interface Meta {
  label: string;
  tone: "good" | "warn" | "bad" | "neutral";
}

/** The happy-path lifecycle, in order. `cancelled` is off-path (terminal). */
export const ORDER_STEPS: { status: OrderStatus; label: string }[] = [
  { status: "awaiting_moq", label: "Joined" },
  { status: "ordered", label: "Ordered" },
  { status: "in_transit", label: "On its way" },
  { status: "delivered", label: "Delivered" },
];

export function orderStatusMeta(status: OrderStatus): Meta {
  switch (status) {
    case "awaiting_moq":
      return { label: "Waiting for group target", tone: "warn" };
    case "ordered":
      return { label: "Ordered from supplier", tone: "neutral" };
    case "in_transit":
      return { label: "On its way", tone: "neutral" };
    case "delivered":
      return { label: "Delivered", tone: "good" };
    case "cancelled":
      return { label: "Cancelled", tone: "bad" };
    default:
      return { label: status, tone: "neutral" };
  }
}

export function escrowMeta(state: EscrowState | undefined): Meta | null {
  switch (state) {
    case "held":
      return { label: "Paid · held in escrow", tone: "good" };
    case "released":
      return { label: "Paid", tone: "good" };
    case "refunded":
      return { label: "Refunded", tone: "neutral" };
    case "pending":
      return { label: "Payment pending", tone: "warn" };
    default:
      return null;
  }
}

/** Buyers can self-cancel only before the order is placed with the supplier. */
export function isCancellable(status: OrderStatus, escrow: EscrowState | undefined): boolean {
  return status === "awaiting_moq" && escrow !== "refunded";
}

const STAGE_LABELS: Record<string, string> = {
  dispatched: "Dispatched by supplier",
  in_transit: "In transit",
  customs: "Clearing customs",
  warehouse: "At our warehouse",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
};

export function stageLabel(stage: string | null | undefined): string {
  if (!stage) return "-";
  return STAGE_LABELS[stage] ?? stage.replace(/_/g, " ");
}
