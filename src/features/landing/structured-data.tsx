import { env } from "@/env";
import type { PublicConfig } from "@/features/auth/public-info";

/**
 * schema.org data for search engines, on the home page:
 *  - Organization: the brand, its site and its logo (Google's logo guideline:
 *    at least 112x112px, crawlable), plus a support contact when configured;
 *  - WebSite: helps search engines show "Ekatostore" as the site name.
 */
export function StructuredData({ config }: { config: PublicConfig | null }) {
  const site = env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  const s = config?.support;
  const phone = s?.whatsapp || s?.phone || null;
  const contact =
    s?.email || phone
      ? {
          "@type": "ContactPoint",
          contactType: "customer support",
          areaServed: "GH",
          availableLanguage: ["en"],
          ...(s?.email ? { email: s.email } : {}),
          ...(phone ? { telephone: `+${phone.replace(/\D/g, "")}` } : {}),
        }
      : null;
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${site}/#organization`,
        name: "Ekatostore",
        url: `${site}/`,
        logo: {
          "@type": "ImageObject",
          url: `${site}/brand/ekatostore-logo-512.png`,
          width: 512,
          height: 512,
        },
        ...(contact ? { contactPoint: [contact] } : {}),
      },
      {
        "@type": "WebSite",
        "@id": `${site}/#website`,
        name: "Ekatostore",
        url: `${site}/`,
        publisher: { "@id": `${site}/#organization` },
      },
    ],
  };
  // "<" escaped so nothing in the data can close the script tag.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
