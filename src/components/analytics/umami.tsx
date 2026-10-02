"use client";

/**
 * Umami (cookieless visitor statistics). Rendered by the root layout only on the
 * production site and only when NEXT_PUBLIC_UMAMI_WEBSITE_ID is set. Every hit
 * goes through beforeSend (src/lib/analytics.ts): staff, payout-link and API
 * pages are dropped and URLs are stripped to utm_* parameters. Honours the
 * browser's Do Not Track setting.
 */
import Script from "next/script";

import { beforeSend } from "@/lib/analytics";

declare global {
  interface Window {
    __ekaUmamiBeforeSend?: typeof beforeSend;
  }
}

// Defined before the tracker loads (it looks the hook up by name).
if (typeof window !== "undefined") window.__ekaUmamiBeforeSend = beforeSend;

export function UmamiAnalytics({ websiteId, scriptUrl }: { websiteId: string; scriptUrl: string }) {
  return (
    <Script
      src={scriptUrl}
      strategy="afterInteractive"
      data-website-id={websiteId}
      data-before-send="__ekaUmamiBeforeSend"
      data-do-not-track="true"
    />
  );
}
