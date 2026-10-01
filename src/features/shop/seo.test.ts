import { describe, expect, it, vi } from "vitest";

import { campaignIndexable, campaignJsonLd, campaignSeoDescription, campaignSeoTitle } from "./seo";
import type { ShopCampaign } from "./types";

vi.mock("@/env", () => ({ env: { NEXT_PUBLIC_APP_URL: "https://ekatostore.co" } }));

const campaign = (over: Partial<ShopCampaign> = {}): ShopCampaign =>
  ({
    id: "abc",
    code: "2041",
    title: "HP laptop group buy",
    product_title: "HP 250 G9 laptop",
    description: "15.6-inch, Core i5,\n8GB RAM.",
    status: "live",
    deadline: "2026-10-14T23:59:00Z",
    images: [{ id: "i1", url: "https://res.cloudinary.com/x/hp.jpg" }],
    category_name: "Laptops",
    retail_price_ghs: "5000",
    committed_units: 30,
    tiers: [
      { id: "t1", label: "Tier 1", sequence: 1, unit_price_ghs: "4250", min_quantity: 1, max_quantity: 49 },
      { id: "t2", label: "Tier 2", sequence: 2, unit_price_ghs: "3990", min_quantity: 50, max_quantity: null },
    ],
    ...over,
  }) as unknown as ShopCampaign;

describe("campaign search copy", () => {
  it("leads with what buyers search: '<product> price in Ghana'", () => {
    expect(campaignSeoTitle(campaign())).toBe("HP 250 G9 laptop price in Ghana: GHS 4,250 group buy");
  });

  it("describes price, saving, guarantees and the deadline", () => {
    const d = campaignSeoDescription(campaign());
    expect(d).toContain("Buy HP 250 G9 laptop in Ghana for GHS 4,250 (15% below shop price)");
    expect(d).toContain("full refund if the group doesn’t fill");
    expect(d).toContain("Closes 14 Oct.");
  });

  it("leaves the saving out when there's no shop price to compare", () => {
    expect(campaignSeoDescription(campaign({ retail_price_ghs: null }))).not.toContain("below shop price");
  });

  it("keeps ended group buys out of search", () => {
    expect(campaignIndexable(campaign({ status: "failed" }))).toBe(false);
    expect(campaignIndexable(campaign({ status: "cancelled" }))).toBe(false);
    expect(campaignIndexable(campaign())).toBe(true);
    expect(campaignSeoDescription(campaign({ status: "failed" }))).toContain("has ended");
  });

  it("describes the product as a pre-order offer in GHS, with breadcrumbs", () => {
    const graph = (campaignJsonLd(campaign()) as { "@graph": Array<Record<string, unknown>> })["@graph"];
    const product = graph[0] as { offers: Record<string, unknown>; url: string; image: string[] };
    expect(product.url).toBe("https://ekatostore.co/campaigns/abc");
    expect(product.image).toEqual(["https://res.cloudinary.com/x/hp.jpg"]);
    expect(product.offers).toMatchObject({
      price: "4250.00",
      priceCurrency: "GHS",
      availability: "https://schema.org/PreOrder",
      priceValidUntil: "2026-10-14",
    });
    expect((graph[1] as { itemListElement: unknown[] }).itemListElement).toHaveLength(3);
  });
});
