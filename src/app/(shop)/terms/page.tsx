import type { Metadata } from "next";
import { getPublicConfig } from "@/features/auth/public-info";
import { legalFacts } from "@/features/legal/facts";
import { LegalPage } from "@/features/legal/legal-page";
import { termsDoc } from "@/features/legal/terms";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Group-buy terms",
  description:
    "How group buys on Ekatostore work: joining, price tiers, payment, cancelling, delivery, refunds and your rights.",
  path: "/terms",
});

export default async function TermsPage() {
  const config = await getPublicConfig().catch(() => null);
  return (
    <LegalPage
      doc={termsDoc(legalFacts(config))}
      related={[
        { href: "/refund-policy", label: "Refund policy" },
        { href: "/privacy", label: "Privacy policy" },
        { href: "/how-it-works", label: "How it works" },
      ]}
    />
  );
}
