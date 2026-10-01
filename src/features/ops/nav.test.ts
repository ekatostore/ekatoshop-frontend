import { describe, expect, it } from "vitest";

import { navTrail, OPS_NAV, resolveActiveHref } from "./nav";

const at = (url: string) => {
  const [path = "", query = ""] = url.split("?");
  return resolveActiveHref(OPS_NAV, path, new URLSearchParams(query));
};

describe("resolveActiveHref", () => {
  it("highlights exactly one item, preferring query-specific matches", () => {
    expect(at("/ops")).toBe("/ops");
    expect(at("/ops/campaigns")).toBe("/ops/campaigns");
    expect(at("/ops/campaigns/moq")).toBe("/ops/campaigns/moq");
    expect(at("/ops/campaigns?status=target_met")).toBe("/ops/campaigns");
    expect(at("/ops/campaigns/failed")).toBe("/ops/campaigns/failed");
    expect(at("/ops/catalog/suppliers/new")).toBe("/ops/catalog?tab=suppliers");
    expect(at("/ops/catalog/suppliers/abc")).toBe("/ops/catalog?tab=suppliers");
    expect(at("/ops/catalog/products/abc")).toBe("/ops/catalog");
    expect(at("/ops/catalog?tab=suppliers&supplier=x")).toBe("/ops/catalog?tab=suppliers");
    expect(at("/ops/customers/abc/orders/new")).toBe("/ops/customers");
    expect(at("/ops/analytics/conversion")).toBe("/ops/analytics");
    expect(at("/ops/campaigns?status=failed")).toBe("/ops/campaigns");
    expect(at("/ops/ledger/reconciliations")).toBe("/ops/ledger/reconciliations");
    expect(at("/ops/ledger/reconciliations/abc")).toBe("/ops/ledger/reconciliations");
    expect(at("/ops/campaigns?status=live")).toBe("/ops/campaigns");
    expect(at("/ops/fulfillment?tab=shipments")).toBe("/ops/fulfillment?tab=shipments");
    expect(at("/ops/catalog?tab=suppliers")).toBe("/ops/catalog?tab=suppliers");
    expect(at("/ops/ledger?tab=journal")).toBe("/ops/ledger?tab=journal");
    expect(at("/ops/ledger")).toBe("/ops/ledger");
    expect(at("/ops/settings/users")).toBe("/ops/settings/users");
    expect(at("/ops/settings/roles/abc")).toBe("/ops/settings/users");
    expect(at("/ops/settings?tab=money")).toBe("/ops/settings");
    expect(at("/ops/settings/audit")).toBe("/ops/settings/audit");
    expect(at("/ops/settings/audit?actor=system&page=2")).toBe("/ops/settings/audit");
  });

  it("keeps the parent active on detail routes and never lets /ops swallow children", () => {
    expect(at("/ops/campaigns/123")).toBe("/ops/campaigns");
    expect(at("/ops/campaigns/new")).toBe("/ops/campaigns/new");
    expect(at("/ops/orders/abc")).toBe("/ops/orders");
    expect(at("/ops/account")).toBeNull();
  });

  it("builds the fallback breadcrumb", () => {
    expect(navTrail("/ops/fulfillment", new URLSearchParams("tab=shipments"))).toEqual(["Fulfilment", "Shipments"]);
  });
});
