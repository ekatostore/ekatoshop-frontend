import type { Metadata } from "next";

import { ClosingCta } from "@/features/landing/components/closing-cta";
import { Guarantees } from "@/features/landing/components/guarantees";
import { Hero } from "@/features/landing/components/hero";
import { HowItWorks } from "@/features/landing/components/how-it-works";
import { LiveRail } from "@/features/landing/components/live-rail";
import { ProofStrip } from "@/features/landing/components/proof-strip";
import { SiteFooter } from "@/features/landing/components/site-footer";
import { Faq } from "@/features/landing/components/faq";
import { Stories } from "@/features/landing/components/stories";
import { WhyCheaper } from "@/features/landing/components/why-cheaper";
import { loadLanding } from "@/features/landing/data";
import { StructuredData } from "@/features/landing/structured-data";
import { getCustomerMe } from "@/features/shop/customer-session";
import { pageMetadata } from "@/lib/seo";
import { fetchCategoryList } from "@/features/shop/server";

export const metadata: Metadata = pageMetadata({
  title: "Ekatostore: group buying in Ghana at import prices",
  description:
    "Buy phones, laptops and appliances in Ghana at import prices by joining a group buy. Duty included, pay with MoMo or card, and get a full refund if the group doesn’t fill.",
  path: "/",
  absoluteTitle: true,
});

/**
 * Landing page: the product first (a real live group buy), proof, the live
 * inventory, then how it works, why it's cheaper, what you can count on,
 * questions, and one closing call to action.
 */
export default async function HomePage() {
  const [data, me, categories] = await Promise.all([loadLanding(), getCustomerMe(), fetchCategoryList()]);
  return (
    <>
      <StructuredData config={data.config} />
      <Hero featured={data.featured} serverNow={data.serverNow} />
      <ProofStrip stats={data.stats} />
      <LiveRail campaigns={data.live} serverNow={data.serverNow} />
      <HowItWorks />
      <WhyCheaper featured={data.featured} comparisons={data.comparisons} />
      <Guarantees />
      <Stories />
      <Faq config={data.config} />
      <ClosingCta />
      <SiteFooter config={data.config} me={me} categories={categories} />
    </>
  );
}
