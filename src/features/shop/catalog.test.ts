import { describe, expect, it } from "vitest";

import { applyCatalog, catalogHref, categoryFamily, matchScore, parseCatalogQuery, type CatalogCampaign } from "./catalog";

const now = new Date("2026-09-15T12:00:00Z");
const tier = (price: string) => [{ id: `t${price}`, label: "Tier 1", sequence: 1, unit_price_ghs: price, min_quantity: 1, max_quantity: null }];
const mk = (id: string, o: Partial<CatalogCampaign>): CatalogCampaign => ({
  id, code: id, title: id, description: "", status: "live", moq_target: 100, committed_units: 10, progress: 0.1, per_buyer_cap: 5,
  deadline: "2026-09-25T00:00:00Z", keep_selling_after_moq: true, product_title: id, product_specs: null,
  category_id: "laptops", category_name: "Laptops & computing", tiers: tier("3890.00"), images: [], ...o,
});

const all = [
  mk("lenovo", { product_title: "Lenovo IdeaPad 3 Ryzen 5", committed_units: 92, deadline: "2026-09-15T18:14:52Z" }),
  mk("dell", { product_title: "Dell Latitude 5420 i7", tiers: tier("5400.00"), committed_units: 40 }),
  mk("hp", { product_title: "HP 250 G9", tiers: tier("4250.00"), committed_units: 85 }),
  mk("fryer", { product_title: "Silver Crest Air Fryer", category_id: "fryers", category_name: "Air fryers", tiers: tier("680.00"), committed_units: 143, status: "target_met" }),
  mk("kettle", { product_title: "Electric Kettle", category_id: "kitchen", category_name: "Kitchen appliances", tiers: tier("185.00"), committed_units: 34, product_specs: { capacity: "1.8L" } }),
];
const categories = [{ id: "laptops", parent: null }, { id: "kitchen", parent: null }, { id: "fryers", parent: "kitchen" }];

describe("search", () => {
  it("matches words across title, category and specs", () => {
    expect(matchScore(all[0] as CatalogCampaign, "laptop")).toBeGreaterThan(0);
    expect(matchScore(all[4] as CatalogCampaign, "1.8l kettle")).toBeGreaterThan(0);
    expect(matchScore(all[4] as CatalogCampaign, "laptop")).toBe(0);
  });
});

describe("filters and facets", () => {
  it("reproduces the search design: laptop, under ₵4,000, near MOQ", () => {
    const q = parseCatalogQuery({ q: "laptop", max: "4000", status: "near_moq" });
    const r = applyCatalog(all, q, { now, categories });
    expect(r.results.map((c) => c.id)).toEqual(["lenovo"]);
    // Clearing the price filter would bring back the HP (85%, ₵4,250).
    expect(r.hiddenBy.price).toBe(1);
    // Near MOQ count ignores its own filter but respects the others.
    expect(r.facets.status.near_moq).toBe(1);
  });
  it("counts each status against the other filters", () => {
    const r = applyCatalog(all, parseCatalogQuery({}), { now, categories });
    expect(r.facets.status).toMatchObject({ near_moq: 2, closing_24h: 1, target_met: 1 });
    expect(r.total).toBe(5);
  });
  it("rolls subcategories up into their parent", () => {
    expect([...categoryFamily(categories, "kitchen")].sort()).toEqual(["fryers", "kitchen"]);
    const r = applyCatalog(all, parseCatalogQuery({ category: "kitchen" }), { now, categories });
    expect(r.results.map((c) => c.id).sort()).toEqual(["fryer", "kettle"]);
  });
  it("sorts closest to MOQ: fewest units to go first, reached last", () => {
    const r = applyCatalog(all, parseCatalogQuery({}), { now, categories });
    expect(r.results.map((c) => c.id)).toEqual(["lenovo", "hp", "dell", "kettle", "fryer"]);
  });
});

describe("closed campaigns and delivery window", () => {
  const closed = mk("old", { product_title: "Old Laptop", status: "failed", deadline: "2026-09-08T00:00:00Z" });
  const soon = mk("soon", { product_title: "Fast Laptop", estimated_delivery: { from: "2026-10-01", to: "2026-10-10" } });
  it("keeps closed campaigns out of the feed but in search, last", () => {
    expect(applyCatalog([...all, closed], parseCatalogQuery({}), { now, categories }).results.map((c) => c.id)).not.toContain("old");
    const r = applyCatalog([...all, closed], parseCatalogQuery({ q: "laptop" }), { now, categories, includeClosed: true });
    expect(r.results[r.results.length - 1]?.id).toBe("old");
  });
  it("filters by estimated delivery and counts each window", () => {
    const r = applyCatalog([...all, soon], parseCatalogQuery({ delivery: "30" }), { now, categories });
    expect(r.results.map((c) => c.id)).toEqual(["soon"]);
    expect(r.facets.delivery[30]).toBe(1);
    expect(r.hiddenBy.delivery).toBe(5);
    expect(applyCatalog(all, parseCatalogQuery({}), { now, categories }).facets.delivery).toEqual({});
  });
});

describe("URLs", () => {
  it("round-trips a query and drops defaults", () => {
    const q = parseCatalogQuery({ q: "laptop", status: "near_moq,closing_24h", max: "4000" });
    expect(catalogHref("/search", q)).toBe("/search?q=laptop&status=near_moq%2Cclosing_24h&max=4000");
    expect(catalogHref("/", parseCatalogQuery({}))).toBe("/");
    expect(parseCatalogQuery({ status: "bogus", sort: "nope" })).toMatchObject({ status: [], sort: "closest" });
  });
});
