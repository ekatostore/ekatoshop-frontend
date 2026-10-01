import { describe, expect, it } from "vitest";

import { addressChangedMessage, dateRange, groupCounts, heldTotal, orderGroup, orderPill, orderTimeline, readFeeDifference, refundSteps, trackingStages, type OrderX } from "./order-view";

const base: OrderX = {
  id: "o1", code: "KG-10472", campaign: "c1", campaign_code: "2041", campaign_title: "HP 250 G9", tier_label: "Tier 2",
  quantity: 2, unit_price_locked: "4250.00", total_amount: "8580.00", status: "awaiting_moq", escrow_state: "held", created_at: "2026-09-14T10:22:00Z",
};

describe("groups and pills", () => {
  it("sorts orders into the four tabs", () => {
    expect(orderGroup(base)).toBe("open");
    expect(orderGroup({ ...base, status: "ordered" })).toBe("open");
    expect(orderGroup({ ...base, status: "in_transit" })).toBe("in_transit");
    expect(orderGroup({ ...base, status: "delivered", escrow_state: "released" })).toBe("completed");
    expect(orderGroup({ ...base, status: "cancelled" })).toBe("refunds");
  });
  it("labels like the designs", () => {
    expect(orderPill(base)).toEqual({ label: "Awaiting MOQ", tone: "warn" });
    expect(orderPill({ ...base, status: "ordered" }).label).toBe("MOQ reached · ordered");
    expect(orderPill({ ...base, status: "cancelled", cancelled_by: "campaign_failed" })).toEqual({ label: "Campaign failed · refund pending", tone: "bad" });
    expect(orderPill({ ...base, status: "cancelled", escrow_state: "refunded" }).label).toBe("Cancelled · refunded");
  });
  it("totals held money and counts tabs", () => {
    const list = [base, { ...base, id: "o2", campaign: "c2", status: "ordered" as const, total_amount: "760.00" }, { ...base, id: "o3", status: "cancelled" as const }];
    expect(heldTotal(list)).toEqual({ amount: 9340, campaigns: 2 });
    expect(groupCounts(list)).toEqual({ open: 2, in_transit: 0, completed: 0, refunds: 1 });
  });
});

describe("order timeline", () => {
  it("marks progress by status and never names the supplier", () => {
    const t = orderTimeline({ ...base, status: "in_transit", estimated_delivery: { from: "2026-09-20", to: "2026-09-22" }, ship_to: { area: "Ashaley Botwe" } });
    expect(t.map((s) => s.state)).toEqual(["done", "done", "done", "current", "upcoming"]);
    expect(t[2]?.label).toBe("Ordered from supplier");
    expect(/PO-|Nantong/.test(JSON.stringify(t))).toBe(false);
    expect(t[4]?.detail).toBe("Estimated 22 Sep · Ashaley Botwe");
  });
  it("prefers the backend timeline", () => {
    const own = [{ key: "x", label: "X", date: null, state: "current" as const }];
    expect(orderTimeline({ ...base, timeline: own })).toBe(own);
  });
});

describe("refund timelines", () => {
  it("failed campaign: joined → MOQ missed → refund pending → refunded", () => {
    const o = { ...base, status: "cancelled" as const, cancelled_by: "campaign_failed" as const, total_amount: "5400.00" };
    const steps = refundSteps(o, { code: "RF-2210", status: "queued", destination_provider: "MTN MoMo", destination_masked: "024 551 7788", created_at: "2026-09-09T08:00:00Z", sla_due_at: "2026-09-15T00:00:00Z" }, { committed_units: 38, moq_target: 120, deadline: "2026-09-08T23:59:00Z" });
    expect(steps.map((s) => s.state)).toEqual(["done", "failed", "current", "upcoming"]);
    expect(steps[1]?.detail).toContain("closed at 38 / 120 units");
    expect(steps[2]?.detail).toBe("Queued 9 Sep · MTN MoMo 024 551 7788");
  });
  it("buyer cancel: cancelled → processing → refunded", () => {
    const steps = refundSteps({ ...base, status: "cancelled", cancelled_at: "2026-09-15T09:47:00Z" }, { code: "RF-2231", status: "processing", sla_due_at: "2026-09-19T12:00:00Z" });
    expect(steps.map((s) => s.label)).toEqual(["Cancelled by you", "Refund processing", "Refunded"]);
    expect(steps[1]?.detail).toBe("expected by 19 Sep");
  });
});

describe("tracking", () => {
  it("derives the five stages from the backend stage and events", () => {
    const { stages, current } = trackingStages({ shipment_code: "SH-1", mode: "sea", route: "Shanghai → Tema", stage: "customs", eta: "2026-09-22", exception: false, events: [{ to_stage: "dispatched", stage_date: "2026-09-06", new_eta: null }] });
    expect(current).toBe(2);
    expect(stages.map((s) => s.state)).toEqual(["done", "done", "current", "upcoming", "upcoming"]);
    expect(stages[0]?.date).toBe("2026-09-06");
    expect(stages[4]).toMatchObject({ date: "2026-09-22", estimated: true });
  });
  it("formats ranges", () => {
    expect(dateRange("2026-09-20", "2026-09-22")).toBe("20–22 Sep");
    expect(dateRange("2026-09-30", "2026-10-02")).toBe("30 Sep – 2 Oct");
  });
});

describe("pricier address", () => {
  it("reads the 402 body with sensible defaults", () => {
    const f = readFeeDifference({ amount: "90.00", wallet_applied: "40.00", amount_due: "50.00", new_delivery_fee: "150.00", pending_expires_at: "2026-09-28T12:30:00Z", pay_with: ["momo", "card", "bogus"] });
    expect(f).toEqual({ amount: 90, walletApplied: 40, amountDue: 50, newFee: 150, expiresAt: "2026-09-28T12:30:00Z", payWith: ["momo", "card"] });
    expect(readFeeDifference({ amount: "90" })).toMatchObject({ amountDue: 90, payWith: ["momo", "card"] });
  });
  it("says what happened to the money", () => {
    expect(addressChangedMessage({ wallet_used: "90.00", wallet_credited: "0.00" })).toBe("Address changed. ₵90 paid from your credit.");
    expect(addressChangedMessage({ wallet_credited: "20" })).toBe("Address changed. ₵20 added to your credit.");
    expect(addressChangedMessage(undefined)).toBe("Address changed.");
  });
});
