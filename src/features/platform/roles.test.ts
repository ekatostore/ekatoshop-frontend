import { describe, expect, it } from "vitest";

import { isMoneyRole, matrixFromRole, roleSummary, roleTone, type RoleWithMatrix, toggleCell, triStateFromMatrix } from "./roles";

const ops = {
  id: "r",
  name: "Ops manager",
  permissions: { campaigns: "edit", shipments: "edit", orders_customers: "edit", refunds_payouts: "view", ledger_finance: "view", messaging: "edit", settings_admin: "none" },
} as unknown as RoleWithMatrix;
const role = (r: Partial<RoleWithMatrix>) => ({ id: "x", name: "X", permissions: {}, ...r }) as unknown as RoleWithMatrix;

describe("role matrix", () => {
  it("builds from legacy levels; purchase orders fall back to shipments", () => {
    const m = matrixFromRole(ops);
    expect(m.purchase_orders).toEqual({ view: true, create: true, edit: true, approve: false });
    expect(m.refunds_payouts).toEqual({ view: true, create: false, edit: false, approve: false });
    expect(m.settings_admin).toEqual({ view: false, create: false, edit: false, approve: false });
  });

  it("keeps money cells off for non-money roles", () => {
    const m = matrixFromRole(ops);
    expect(toggleCell(m, "refunds_payouts", "approve", true, isMoneyRole(ops))).toBe(m);
    expect(isMoneyRole(role({ name: "Finance" }))).toBe(true);
    expect(isMoneyRole(ops)).toBe(false);
  });

  it("implies view and clears the row when view is removed", () => {
    let m = matrixFromRole(ops);
    m = toggleCell(m, "settings_admin", "edit", true, false);
    expect(m.settings_admin?.view).toBe(true);
    m = toggleCell(m, "campaigns", "view", false, false);
    expect(m.campaigns).toEqual({ view: false, create: false, edit: false, approve: false });
  });

  it("maps to the legacy tri-state; PO rights raise shipments", () => {
    const m = toggleCell(matrixFromRole(role({ name: "Warehouse", permissions: { shipments: "view" } })), "purchase_orders", "edit", true, false);
    const tri = triStateFromMatrix(m);
    expect(tri.shipments).toBe("edit");
    expect(tri.campaigns).toBe("none");
  });

  it("summarises and colours roles", () => {
    expect(roleSummary(role({ name: "Owner" }))).toBe("All, incl. refunds & payouts");
    expect(roleSummary(role({ name: "Warehouse", description: "Shipment stages only" }))).toBe("Shipment stages only");
    expect(roleSummary(ops)).toBe("Campaigns, POs, shipments, orders, messaging");
    expect(roleTone("Finance")).toBe("good");
    expect(roleTone("Warehouse")).toBe("warn");
  });
});
