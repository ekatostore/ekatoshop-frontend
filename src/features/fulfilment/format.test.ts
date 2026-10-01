import { describe, expect, it } from "vitest";

import { isPoOverdue, poEtaCell, poPill, SHIPMENT_STEP_LABEL, shipmentPill } from "./format";

const now = new Date("2026-09-15T10:00:00");

describe("purchase orders", () => {
  it("flags overdue against the ETA until shipped", () => {
    expect(poPill({ stage: "in_production", eta: "2026-09-06" }, now)).toEqual({ label: "Overdue 9d", tone: "bad" });
    expect(isPoOverdue({ stage: "shipped", eta: "2026-09-01" }, now)).toBe(false);
    expect(poEtaCell({ stage: "issued", eta: "2026-09-15" }, now).tone).toBe("ink");
  });
  it("labels stages like the design", () => {
    expect(poPill({ stage: "deposit_sent", eta: "2026-10-24" }, now)).toEqual({ label: "Deposit sent", tone: "warn" });
    expect(poPill({ stage: "shipped", eta: "2026-09-22", shipment_code: "BL-77213" }, now).label).toBe("Shipped · BL-77213");
  });
  it("formats the ETA cell with short English months", () => {
    expect(poEtaCell({ stage: "in_production", eta: "2026-09-06" }, now)).toEqual({ text: "past 6 Sep", tone: "bad" });
    expect(poEtaCell({ stage: "received", eta: "2026-09-02" }, now)).toEqual({ text: "done 2 Sep", tone: "muted" });
  });
});

describe("shipments", () => {
  it("shows exceptions and partial delivery", () => {
    expect(shipmentPill({ current_stage: "customs", exception_flag: true })).toEqual({ label: "Held at customs", tone: "bad" });
    expect(shipmentPill({ current_stage: "delivered", order_count: 120, delivered_order_count: 118 }).label).toBe("Delivered 118/120");
  });
  it("names stepper stages from the route", () => {
    expect(SHIPMENT_STEP_LABEL.customs({ dest: "Tema" })).toBe("Customs · Tema");
    expect(SHIPMENT_STEP_LABEL.warehouse({ warehouse: "Spintex" })).toBe("Warehouse · Spintex");
    expect(SHIPMENT_STEP_LABEL.in_transit({ mode: "air" })).toBe("In transit - air");
  });
});
