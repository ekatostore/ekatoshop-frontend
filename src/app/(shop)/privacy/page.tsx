import type { Metadata } from "next";
import { getPublicConfig } from "@/features/auth/public-info";
import { legalFacts } from "@/features/legal/facts";
import { LegalPage } from "@/features/legal/legal-page";
import { privacyDoc } from "@/features/legal/privacy";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Privacy policy",
  description:
    "What personal data Ekatostore collects, why, who it’s shared with, how long it’s kept, and your rights under Ghana’s Data Protection Act.",
  path: "/privacy",
});

export default async function PrivacyPage() {
  const config = await getPublicConfig().catch(() => null);
  return (
    <LegalPage
      doc={privacyDoc(legalFacts(config))}
      related={[
        { href: "/terms", label: "Group-buy terms" },
        { href: "/refund-policy", label: "Refund policy" },
      ]}
    />
  );
}
