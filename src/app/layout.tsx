import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { UmamiAnalytics } from "@/components/analytics/umami";
import { OverflowReporter } from "@/components/dev/overflow-reporter";
import { Toaster } from "@/components/ui/toaster";
import { env } from "@/env";
import { ChallengeProvider } from "@/features/auth/turnstile";
import { QueryProvider } from "@/providers/query-provider";
import { ThemeProvider, themeInitScript } from "@/providers/theme-provider";
import { liteInitScript } from "@/lib/lite/lite";
import { DEFAULT_DESCRIPTION, isProductionSite, NOINDEX, SITE_LOCALE, SITE_NAME } from "@/lib/seo";
import { palette } from "@/styles/tokens";
import { ServiceWorker } from "@/components/pwa/service-worker";
import { ZodConfig } from "@/components/zod-config";

import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  // Absolute URLs for icons and link previews (crawlers need them). The icons
  // themselves are files: src/app/favicon.ico, icon.svg, apple-icon.png.
  metadataBase: new URL(env.NEXT_PUBLIC_APP_URL),
  applicationName: SITE_NAME,
  // iPhones/iPads (incl. older iOS that only partly reads the manifest): open full screen
  // from the home screen, with our name under the icon (icon: src/app/apple-icon.png).
  appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: "black-translucent" },
  title: { default: SITE_NAME, template: "%s · Ekatostore" },
  description: DEFAULT_DESCRIPTION,
  // Pages set their own canonical URL and preview (see src/lib/seo.ts); these are the fallbacks.
  openGraph: { siteName: SITE_NAME, locale: SITE_LOCALE, type: "website" },
  twitter: { card: "summary_large_image" },
  // Only the live site is indexed - staging, previews and localhost never compete with it.
  ...(isProductionSite() ? {} : { robots: NOINDEX }),
};

export const viewport: Viewport = {
  themeColor: palette.ink,
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html
      lang="en-GH"
      className={fontVariables}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        {/* Before anything paints: apply the saved light/dark choice (no flash on reload). */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        {/* Lite mode (data saver): decided before anything paints, remembered in a cookie. */}
        <script dangerouslySetInnerHTML={{ __html: liteInitScript }} />
      </head>
      <body className="min-h-dvh font-sans antialiased">
        <ThemeProvider>
          <QueryProvider>
            <ChallengeProvider>{children}</ChallengeProvider>
          </QueryProvider>
        </ThemeProvider>
        <Toaster />
        <ServiceWorker />
        <ZodConfig />
        {env.NEXT_PUBLIC_UMAMI_WEBSITE_ID && isProductionSite() ? (
          <UmamiAnalytics websiteId={env.NEXT_PUBLIC_UMAMI_WEBSITE_ID} scriptUrl={env.NEXT_PUBLIC_UMAMI_SCRIPT_URL} />
        ) : null}
        {process.env.NODE_ENV === "development" ? <OverflowReporter /> : null}
      </body>
    </html>
  );
}
