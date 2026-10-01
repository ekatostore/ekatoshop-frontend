import { describe, expect, it } from "vitest";

import { can, PERMISSION_AREAS, visibleAreas, type StaffMe } from "./permissions";

function staff(permissions: StaffMe["permissions"], is_superuser = false): StaffMe {
  return { id: "u1", email: "x@ekatostore.co", full_name: "X", role: "Ops manager", is_superuser, two_factor_enabled: true, can_move_money: false, permissions };
}

describe("purchase_orders area", () => {
  it("is a first-class area", () => {
    expect(PERMISSION_AREAS).toContain("purchase_orders");
  });

  it("is granted only by its own flags - shipments rights don't imply it", () => {
    expect(can(staff({ purchase_orders: { view: true } }), "purchase_orders")).toBe(true);
    expect(can(staff({ shipments: { view: true, edit: true } }), "purchase_orders")).toBe(false);
    expect(can(staff({}), "purchase_orders")).toBe(false);
  });

  it("shows up in visible areas, and a superuser always has it", () => {
    expect(visibleAreas(staff({ purchase_orders: { view: true } }))).toEqual(["purchase_orders"]);
    expect(can(staff({}, true), "purchase_orders", "approve")).toBe(true);
  });
});
