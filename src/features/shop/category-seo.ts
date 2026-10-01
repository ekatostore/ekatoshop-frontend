import { absoluteUrl } from "@/lib/seo";

import type { ShopCategoryPage } from "./types";

/**
 * Search copy for /categories/<slug>, written around "<category> in Ghana".
 * Pure functions, so the wording is testable.
 */
export function categorySeoTitle(c: Pick<ShopCategoryPage, "name">): string {
  return `${c.name} in Ghana: group-buy prices`;
}

export function categorySeoDescription(c: Pick<ShopCategoryPage, "name" | "description">): string {
  const own = (c.description || "").replace(/\s+/g, " ").trim();
  if (own) return own.length > 300 ? `${own.slice(0, 297).trimEnd()}...` : own;
  return `Buy ${c.name.toLowerCase()} in Ghana at import prices by joining a group buy. Duty included, pay with MoMo or card, and get a full refund if the group doesn’t fill.`;
}

/** An empty category is thin content: keep it out of search until a group buy opens. */
export function categoryIndexable(c: Pick<ShopCategoryPage, "campaign_count">): boolean {
  return c.campaign_count > 0;
}

/** schema.org: the breadcrumb trail, and the group buys listed on the page. */
export function categoryJsonLd(c: ShopCategoryPage, campaigns: Array<{ id: string; name: string }>): object {
  const url = absoluteUrl(`/categories/${c.slug}`);
  const trail = [
    { name: "Home", item: absoluteUrl("/") },
    ...(c.parent ? [{ name: c.parent.name, item: absoluteUrl(`/categories/${c.parent.slug}`) }] : []),
    { name: c.name, item: url },
  ];
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: trail.map((t, i) => ({ "@type": "ListItem", position: i + 1, ...t })),
      },
      {
        "@type": "ItemList",
        name: categorySeoTitle(c),
        url,
        numberOfItems: campaigns.length,
        itemListElement: campaigns.slice(0, 30).map((x, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: x.name,
          url: absoluteUrl(`/campaigns/${x.id}`),
        })),
      },
    ],
  };
}
