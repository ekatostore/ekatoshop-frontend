import "server-only";

import { getPublicConfig, getPublicStats, type PublicConfig, type PublicStats } from "@/features/auth/public-info";
import { currentBand, isOpen } from "@/features/shop/campaign-math";
import { fetchCampaigns } from "@/features/shop/queries";
import type { ShopCampaign } from "@/features/shop/types";

export interface Comparison {
  id: string;
  title: string;
  group: number;
  shop: number;
  pct: number;
}

export interface LandingData {
  serverNow: string;
  /** The hero's live campaign: open, with tiers, closest to its target without passing it. */
  featured: ShopCampaign | null;
  live: ShopCampaign[];
  comparisons: Comparison[];
  stats: PublicStats | null;
  config: PublicConfig | null;
}

/** Everything the landing page shows, fetched once. Any part can fail on its own. */
export async function loadLanding(): Promise<LandingData> {
  const now = new Date();
  const [page, stats, config] = await Promise.all([
    fetchCampaigns({ status: "live", ordering: "deadline" }).catch(() => null),
    getPublicStats().catch(() => null),
    getPublicConfig().catch(() => null),
  ]);
  const open = (page?.results ?? []).filter((c) => isOpen(c, now));

  const ratio = (c: ShopCampaign) => c.committed_units / Math.max(1, c.moq_target);
  const featured =
    [...open].filter((c) => c.tiers.length > 1 && ratio(c) < 1).sort((a, b) => ratio(b) - ratio(a))[0] ??
    [...open].sort((a, b) => ratio(b) - ratio(a))[0] ??
    null;

  const comparisons = open
    .map((c) => {
      const group = currentBand(c)?.price ?? 0;
      const shop = Number(c.retail_price_ghs);
      return { id: c.id, title: c.product_title || c.title, group, shop, pct: shop > 0 ? Math.round(((shop - group) / shop) * 100) : 0 };
    })
    .filter((x) => x.group > 0 && Number.isFinite(x.shop) && x.shop > x.group && x.pct >= 5)
    .sort((a, b) => b.pct - a.pct)
    .slice(0, 4);

  return { serverNow: now.toISOString(), featured, live: open.slice(0, 6), comparisons, stats, config };
}
