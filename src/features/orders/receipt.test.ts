import { describe, expect, it } from "vitest";

import { normalizeOrder } from "./order-view";
import { normalizeReceipt, RECEIPT_TITLE, type Receipt } from "./receipt";

const fb: Receipt = {
  title: RECEIPT_TITLE, number: "KG-10201", issued_at: "2026-08-14T10:22:00Z",
  seller: { name: "Ekatostore Ltd", address: "14 Spintex Road, Accra", tin: "C0012948810" },
  billed_to: { name: "Ama", phone: "+233245517788", address: "Ashaley Botwe" },
  lines: [{ description: "Towels", qty: 3, unit: "240", total: "720" }],
  delivery: { label: "Delivery - Accra", amount: "60" }, vat: null, total: "780", payment: null, notes: ["Import duty and clearing included."],
};

describe("receipt", () => {
  it("reads the backend's receipt and keeps its title", () => {
    const r = normalizeReceipt({ title: "Payment receipt - not a GRA VAT invoice", number: "RC-00931", items: [{ title: "Towels", quantity: 3, unit_price: "240.00", line_total: "720.00" }], vat_amount: "101.74", vat_pct: "15", total: "780.00" }, fb);
    expect(r.number).toBe("RC-00931");
    expect(r.lines[0]).toMatchObject({ description: "Towels", qty: 3, unit: "240.00", total: "720.00" });
    expect(r.vat).toEqual({ rate: "15%", amount: "101.74", included: true });
    expect(r.seller.tin).toBe("C0012948810");
  });
  it("prints no VAT line when the backend records none", () => {
    expect(normalizeReceipt({ vat: { amount: "0.00" } }, fb).vat).toBeNull();
    expect(normalizeReceipt(null, fb)).toBe(fb);
  });
});

describe("order names", () => {
  it("maps campaign_card, timeline stage and expected_by", () => {
    const o = normalizeOrder({ id: "o", code: "KG-1", campaign: "c", campaign_code: "1", campaign_title: "T", tier_label: "Tier 2", quantity: 1, unit_price_locked: "1", total_amount: "1", status: "cancelled", created_at: "2026-09-01T10:00:00Z",
      campaign_card: { id: "c", moq_target: 120, committed_units: 38, deadline: "2026-09-08T23:59:00Z", status: "failed" },
      timeline: [{ stage: "pending_moq", label: "Pending MOQ", date: null, state: "done" }],
      refund: { code: "RF-1", status: "queued", expected_by: "2026-09-15T12:00:00Z" } });
    expect(o.campaign_summary?.moq_target).toBe(120);
    expect(o.timeline?.[0]?.key).toBe("pending_moq");
    expect(o.refund?.sla_due_at).toBe("2026-09-15T12:00:00Z");
  });
});
