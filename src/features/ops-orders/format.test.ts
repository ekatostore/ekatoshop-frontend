import { describe, expect, it } from "vitest";

import { addressLines, adminOrderPill, methodRefLabel, nextAction, paymentPill, primaryPayment } from "./format";
import type { AdminOrder, Payment } from "./types";

const order = (o: Partial<AdminOrder>): AdminOrder => ({
  id: "o1",
  code: "KG-10472",
  customer: "c1",
  campaign: "cmp1",
  campaign_code: "2041",
  chosen_tier: "t2",
  quantity: 2,
  unit_price_locked: "4250.00",
  total_amount: "8580.00",
  status: "awaiting_moq",
  events: [],
  payments: [],
  created_at: "2026-09-15T09:42:00Z",
  updated_at: "2026-09-15T09:42:00Z",
  ...o,
});

const pay = (o: Partial<Payment>): Payment => ({
  id: "p1",
  channel: "mobile_money",
  amount: "8580.00",
  status: "succeeded",
  created_at: "2026-09-15T09:42:00Z",
  ...o,
});

describe("adminOrderPill", () => {
  it("matches the master-orders design labels", () => {
    expect(adminOrderPill(order({ escrow_state: "held" }))).toEqual({ label: "Awaiting MOQ", tone: "warn" });
    expect(adminOrderPill(order({ status: "ordered", po_code: "PO-0488" }))).toEqual({ label: "Ordered · PO-0488", tone: "good" });
    expect(
      adminOrderPill(order({ status: "in_transit", shipment_stage: "customs", shipment_location: "Tema" })),
    ).toEqual({ label: "Customs · Tema", tone: "info" });
    expect(adminOrderPill(order({ status: "cancelled", refund_status: "queued" }))).toEqual({ label: "Refund pending", tone: "bad" });
    expect(adminOrderPill(order({ status: "delivered" }))).toEqual({ label: "Delivered", tone: "good" });
  });
});

describe("nextAction", () => {
  it("derives the NEXT ACTION column", () => {
    expect(nextAction(order({ escrow_state: "held" }))?.label).toBe("Hold");
    expect(nextAction(order({ status: "in_transit", shipment_id: "s1", shipment_stage: "customs" }))?.href).toBe(
      "/ops/fulfillment/shipments/s1?action=last-mile",
    );
    expect(nextAction(order({ status: "cancelled", refund_status: "queued", refund_id: "r9" }))).toEqual({
      label: "Approve refund",
      href: "/ops/money/refunds/r9",
      tone: "danger",
    });
    expect(nextAction(order({ status: "delivered" }))).toBeNull();
  });

  it("prefers the server's next_action when sent", () => {
    expect(nextAction(order({ next_action: { code: "chase", label: "Call buyer" } }))?.label).toBe("Call buyer");
  });
});

describe("payments", () => {
  it("formats METHOD / REF like the participants design", () => {
    expect(methodRefLabel(pay({ provider: "MTN MoMo", provider_reference: "MM-8841-2Q7" }))).toBe("MoMo · MM-8841");
    expect(methodRefLabel(pay({ channel: "card_hosted", provider: "Visa", card_last4: "4291" }))).toBe("Visa · 4291");
    expect(methodRefLabel(pay({ channel: "bank", status: "confirming" }))).toBe("Bank · pending");
    expect(methodRefLabel(pay({ status: "failed" }))).toBe("MoMo · failed");
  });

  it("derives the STATUS pill from escrow, then the latest attempt", () => {
    expect(paymentPill(order({ escrow_state: "held" }))).toEqual({ label: "Paid", tone: "good" });
    expect(paymentPill(order({ escrow_state: "pending", payments: [pay({ status: "failed" })] }))).toEqual({
      label: "Payment failed",
      tone: "bad",
    });
    expect(paymentPill(order({ escrow_state: "pending", payments: [pay({ status: "confirming" })] }))).toEqual({
      label: "Confirming",
      tone: "warn",
    });
  });

  it("picks the succeeded payment over a later failed one", () => {
    const ok = pay({ id: "a", created_at: "2026-09-01T00:00:00Z" });
    const failed = pay({ id: "b", status: "failed", created_at: "2026-09-02T00:00:00Z" });
    expect(primaryPayment([ok, failed])?.id).toBe("a");
  });
});

describe("addressLines", () => {
  it("builds the buyer card address", () => {
    expect(addressLines({ line1: "House 12, Lakeside Estate", area: "Ashaley Botwe", city: "Accra" })).toEqual([
      "House 12, Lakeside Estate",
      "Ashaley Botwe, Accra",
    ]);
  });
});
