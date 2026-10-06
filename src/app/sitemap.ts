import type { MetadataRoute } from "next";

import { fetchCampaigns } from "@/features/shop/queries";
import { fetchCategoryList } from "@/features/shop/server";
import type { ShopCampaign } from "@/features/shop/types";
import { ARTICLES } from "@/features/support/help-content";
import { absoluteUrl } from "@/lib/seo";

/** Rebuilt at most hourly: new group buys show up for search engines within the hour. */
export const revalidate = 3600;

const MAX_PAGES = 20;

/**
 * /sitemap.xml: every public page worth finding in search - the shop pages,
 * help articles, and each open group buy (live, closing soon, target met).
 * If the API is down, the static pages are still listed.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const fixed: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/live"), changeFrequency: "hourly", priority: 0.9 },
    { url: absoluteUrl("/browse"), changeFrequency: "daily", priority: 0.8 },
    { url: absoluteUrl("/how-it-works"), changeFrequency: "monthly", priority: 0.7 },
    { url: absoluteUrl("/install"), changeFrequency: "monthly", priority: 0.5 },
    { url: absoluteUrl("/support"), changeFrequency: "monthly", priority: 0.5 },
    { url: absoluteUrl("/refund-policy"), changeFrequency: "yearly", priority: 0.4 },
    { url: absoluteUrl("/terms"), changeFrequency: "yearly", priority: 0.3 },
    { url: absoluteUrl("/privacy"), changeFrequency: "yearly", priority: 0.3 },
    ...ARTICLES.map((a) => ({ url: absoluteUrl(`/support/help/${a.slug}`), changeFrequency: "monthly" as const, priority: 0.5 })),
  ];

  const campaigns: ShopCampaign[] = [];
  try {
    for (let page = 1; page <= MAX_PAGES; page++) {
      const res = await fetchCampaigns({ page, ordering: "-created_at" });
      campaigns.push(...res.results);
      if (!res.next) break;
    }
  } catch {
    // API unavailable: still serve the fixed pages.
  }
  // Only categories with open group buys (the shop list) - empty ones are kept out of search.
  const categories = (await fetchCategoryList()).filter((c) => c.slug);
  const open = new Set(["live", "closing", "target_met"]);
  return [
    ...fixed.map((e) => ({ ...e, lastModified: now })),
    ...categories.map((c) => ({ url: absoluteUrl(`/categories/${c.slug}`), changeFrequency: "daily" as const, priority: 0.8, lastModified: now })),
    ...campaigns
      .filter((c) => open.has(c.status))
      .map((c) => ({ url: absoluteUrl(`/campaigns/${c.id}`), changeFrequency: "hourly" as const, priority: 0.8 })),
  ];
}
