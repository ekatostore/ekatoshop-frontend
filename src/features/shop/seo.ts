import { absoluteUrl, SITE_NAME, siteUrl } from "@/lib/seo";

import { currentBand, ghs } from "./campaign-math";
import type { ShopCampaign } from "./types";

/**
 * Search copy for a group-buy page, written around what buyers type:
 * "<product> price in Ghana". Pure functions, so the wording is testable.
 */
const OPEN = new Set(["live", "closing", "target_met"]);

const nameOf = (c: ShopCampaign) => (c.product_title || c.title).trim();

function savingPct(c: ShopCampaign, price: number | null): number | null {
  const retail = Number(c.retail_price_ghs ?? NaN);
  if (!price || !Number.isFinite(retail) || retail <= price) return null;
  const pct = Math.round(((retail - price) / retail) * 100);
  return pct >= 3 ? pct : null;
}

function closes(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Accra" });
}

export function campaignSeoTitle(c: ShopCampaign): string {
  const band = currentBand(c);
  return band ? `${nameOf(c)} price in Ghana: ${ghs(band.price)} group buy` : `${nameOf(c)} in Ghana: group buy`;
}

export function campaignSeoDescription(c: ShopCampaign): string {
  const band = currentBand(c);
  const price = band?.price ?? null;
  const pct = savingPct(c, price);
  if (!OPEN.has(c.status)) {
    return `${nameOf(c)} group buy on ${SITE_NAME}. This group buy has ended - see the group buys open now in Ghana.`;
  }
  const lead = price
    ? `Buy ${nameOf(c)} in Ghana for ${ghs(price)}${pct ? ` (${pct}% below shop price)` : ""} by joining a group buy.`
    : `Buy ${nameOf(c)} in Ghana by joining a group buy.`;
  const when = closes(c.deadline);
  return `${lead} Duty included, pay with MoMo or card, full refund if the group doesn’t fill.${when ? ` Closes ${when}.` : ""}`;
}

/** Ended group buys have nothing to buy: keep them out of search results. */
export function campaignIndexable(c: ShopCampaign): boolean {
  return c.status !== "failed" && c.status !== "cancelled" && c.status !== "draft";
}

/** schema.org Product + Offer (a group buy is a pre-order) and its breadcrumb trail. */
export function campaignJsonLd(c: ShopCampaign): object {
  const url = absoluteUrl(`/campaigns/${c.id}`);
  const band = currentBand(c);
  const open = OPEN.has(c.status);
  const plain = (c.description || "").replace(/\s+/g, " ").trim().slice(0, 500);
  const product: Record<string, unknown> = {
    "@type": "Product",
    "@id": `${url}#product`,
    name: nameOf(c),
    url,
    sku: c.code,
    ...(c.images.length ? { image: c.images.map((i) => i.url) } : {}),
    ...(plain ? { description: plain } : {}),
    ...(c.category_name ? { category: c.category_name } : {}),
  };
  if (band) {
    product.offers = {
      "@type": "Offer",
      url,
      price: band.price.toFixed(2),
      priceCurrency: "GHS",
      availability: open ? "https://schema.org/PreOrder" : "https://schema.org/Discontinued",
      ...(c.deadline ? { priceValidUntil: c.deadline.slice(0, 10) } : {}),
      areaServed: "GH",
      seller: { "@type": "Organization", "@id": `${siteUrl()}/#organization`, name: SITE_NAME },
    };
  }
  return {
    "@context": "https://schema.org",
    "@graph": [
      product,
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") },
          c.category_slug && c.category_name
            ? { "@type": "ListItem", position: 2, name: c.category_name, item: absoluteUrl(`/categories/${c.category_slug}`) }
            : { "@type": "ListItem", position: 2, name: "Group buys", item: absoluteUrl("/live") },
          { "@type": "ListItem", position: 3, name: nameOf(c), item: url },
        ],
      },
    ],
  };
}
