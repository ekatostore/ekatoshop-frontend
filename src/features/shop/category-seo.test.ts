import { describe, expect, it, vi } from "vitest";

import { categoryIndexable, categoryJsonLd, categorySeoDescription, categorySeoTitle } from "./category-seo";
import type { ShopCategoryPage } from "./types";

vi.mock("@/env", () => ({ env: { NEXT_PUBLIC_APP_URL: "https://ekatostore.co" } }));

const page = (over: Partial<ShopCategoryPage> = {}): ShopCategoryPage => ({
  id: "c1",
  name: "Laptops",
  slug: "laptops",
  description: "",
  image_url: "",
  campaign_count: 3,
  parent: null,
  children: [],
  ...over,
});

describe("category search copy", () => {
  it("leads with '<Category> in Ghana'", () => {
    expect(categorySeoTitle(page())).toBe("Laptops in Ghana: group-buy prices");
  });

  it("uses the intro Ops wrote, else a sensible default", () => {
    expect(categorySeoDescription(page({ description: "Work and school laptops at import prices." }))).toBe(
      "Work and school laptops at import prices.",
    );
    expect(categorySeoDescription(page())).toContain("Buy laptops in Ghana at import prices");
    expect(categorySeoDescription(page({ description: "x ".repeat(400) })).length).toBeLessThanOrEqual(300);
  });

  it("keeps empty categories out of search until a group buy opens", () => {
    expect(categoryIndexable(page({ campaign_count: 0 }))).toBe(false);
    expect(categoryIndexable(page())).toBe(true);
  });

  it("describes the breadcrumb trail through the parent, and the listed group buys", () => {
    const data = categoryJsonLd(page({ name: "Ultrabooks", slug: "ultrabooks", parent: { id: "c1", name: "Laptops", slug: "laptops" } }), [
      { id: "abc", name: "HP 250 G9 laptop" },
    ]) as { "@graph": Array<{ itemListElement: Array<Record<string, unknown>> }> };
    const [crumbs, list] = data["@graph"];
    expect(crumbs?.itemListElement.map((i) => i.item)).toEqual([
      "https://ekatostore.co/",
      "https://ekatostore.co/categories/laptops",
      "https://ekatostore.co/categories/ultrabooks",
    ]);
    expect(list?.itemListElement[0]).toMatchObject({ position: 1, url: "https://ekatostore.co/campaigns/abc" });
  });
});
