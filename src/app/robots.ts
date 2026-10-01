import type { MetadataRoute } from "next";

import { isProductionSite, siteUrl } from "@/lib/seo";

/**
 * /robots.txt. The live site lets search engines crawl the shop and keeps them
 * out of private areas (accounts, checkout, sign-in, the Ops console, the API).
 * Any other host (staging, previews, localhost) is closed to crawlers entirely.
 */
export default function robots(): MetadataRoute.Robots {
  if (!isProductionSite()) {
    return { rules: [{ userAgent: "*", disallow: "/" }] };
  }
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/ops", "/api", "/account", "/orders", "/checkout", "/notifications", "/saved", "/requests",
          "/search", "/secure", "/support/new", "/support/pick", "/login", "/signup", "/verify",
          "/verify-email", "/forgot-password", "/password-updated", "/google",
        ],
      },
    ],
    sitemap: `${siteUrl()}/sitemap.xml`,
    host: siteUrl(),
  };
}
