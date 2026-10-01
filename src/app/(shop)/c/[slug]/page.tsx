import { permanentRedirect, redirect } from "next/navigation";

import { fetchCampaignByCode } from "@/features/shop/queries";
import { parseShareSlug } from "@/features/shop/share-link";

export const dynamic = "force-dynamic";

/**
 * /c/{code}-{slug} - the short link staff share (CampaignAdmin.share_url).
 * Looks the code up (GET shop/campaigns/by-code/{code}/) and redirects to the
 * campaign page. If it isn't public any more (failed, cancelled) or the link
 * is mangled, falls back to a shop search for the slug's words.
 */
export default async function ShortLinkPage({ params }: { params: Promise<{ slug: string }> }) {
  const parsed = parseShareSlug((await params).slug);
  const campaign = parsed ? await fetchCampaignByCode(parsed.code).catch(() => null) : null;
  // Permanent (308): shared short links pass their search value to the campaign page.
  if (campaign) permanentRedirect(`/campaigns/${campaign.id}`);
  const words = parsed?.words;
  redirect(words ? `/search?q=${encodeURIComponent(words)}` : "/");
}
