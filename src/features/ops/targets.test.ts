import { describe, expect, it } from "vitest";

import { normalizeTargetType, targetHref } from "./targets";

describe("normalizeTargetType", () => {
  it("accepts snake case, camel case and Django app labels", () => {
    expect(normalizeTargetType("purchase_order")).toBe("purchaseorder");
    expect(normalizeTargetType("PurchaseOrder")).toBe("purchaseorder");
    expect(normalizeTargetType("fulfillment.purchaseorder")).toBe("purchaseorder");
    expect(normalizeTargetType(null)).toBe("");
  });
});

describe("targetHref", () => {
  it("routes every object the console has a page for", () => {
    expect(targetHref("campaign", "c1")).toBe("/ops/campaigns/c1");
    expect(targetHref("order", "o1")).toBe("/ops/orders/o1");
    expect(targetHref("refund", "r1")).toBe("/ops/money/refunds/r1");
    expect(targetHref("shipment", "s1")).toBe("/ops/fulfillment/shipments/s1");
    expect(targetHref("customer", "k1")).toBe("/ops/customers/k1");
    expect(targetHref("finance.reconciliationrun", "x")).toBe("/ops/ledger/reconciliations/x");
    expect(targetHref("role", "ro")).toBe("/ops/settings/roles/ro");
  });

  it("sends list-only objects to their list", () => {
    expect(targetHref("staff_user", "u1")).toBe("/ops/settings/users");
    expect(targetHref("export_job", "e1")).toBe("/ops/settings?tab=data");
  });

  it("maps settings groups to their tab", () => {
    expect(targetHref("settings", null, "campaign")).toBe("/ops/settings?tab=campaigns");
    expect(targetHref("settings", null, "Money")).toBe("/ops/settings?tab=money");
    expect(targetHref("settings", null, "unknown")).toBe("/ops/settings");
  });

  it("returns null when it can't link", () => {
    expect(targetHref("campaign", null)).toBeNull();
    expect(targetHref("wormhole", "x")).toBeNull();
    expect(targetHref(undefined, "x")).toBeNull();
  });
});
