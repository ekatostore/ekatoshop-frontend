import { withSentryConfig } from "@sentry/nextjs/config";   // moved here in @sentry/nextjs v11
import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // Production only: browsers always use HTTPS for ekatostore.com and its subdomains
  // (api is HTTPS, notifications is email-only). Never sent on localhost.
  ...(process.env.NODE_ENV === "production"
    ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]
    : []),
];

const nextConfig: NextConfig = {
  // React Compiler is off (enable via experimental.reactCompiler + the babel
  // plugin if you want it). typedRoutes off: the app uses dynamic template hrefs.
  typedRoutes: false,
  poweredByHeader: false,
  // Version-skew protection: each Render deploy gets its own id (its git commit).
  // A tab still running an older deploy hard-reloads on navigation instead of
  // calling server actions that no longer exist ("Failed to find Server Action").
  deploymentId: process.env.RENDER_GIT_COMMIT || undefined,

  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "http", hostname: "127.0.0.1", port: "8000" },
      { protocol: "http", hostname: "localhost", port: "8000" },
    ],
  },

  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // The service worker must always be re-checked, or app updates get stuck.
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] },
      // Development only: /dev/stress shows itself in frames (one per phone width), which
      // DENY blocks ("localhost refused to connect"). SAMEORIGIN still refuses other sites.
      // Later rules override earlier ones for the same header. Production stays DENY.
      ...(process.env.NODE_ENV === "production"
        ? []
        : [{ source: "/dev/:path*", headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }] }]),
    ];
  },
};

// Sentry: reports go through /monitoring on our own domain (ad-blockers drop
// direct requests to Sentry). Source maps upload only when SENTRY_AUTH_TOKEN is set.
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  tunnelRoute: "/monitoring",
  silent: true,
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
});
