import { withSentryConfig } from "@sentry/nextjs/config";   // moved here in @sentry/nextjs v11
import type { NextConfig } from "next";

// Content Security Policy - ENFORCED (switched from report-only on 2026-10-07 after a
// clean trial: no violations in production). Anything the browser loads from a host not
// listed here is blocked. Adding a new third-party script, iframe, image host or API?
// Add its host to the right directive below. To trial a change safely, temporarily send
// it as "Content-Security-Policy-Report-Only" and watch the browser console.
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://js.paystack.co https://accounts.google.com https://challenges.cloudflare.com https://cloud.umami.is https://cdnjs.cloudflare.com",
  "style-src 'self' 'unsafe-inline' https://accounts.google.com",
  "img-src 'self' data: blob: https://res.cloudinary.com https://lh3.googleusercontent.com",
  "font-src 'self' data:",
  "connect-src 'self' https://api.ekatostore.com https://api.cloudinary.com https://*.ingest.sentry.io https://*.sentry.io https://api.paystack.co https://accounts.google.com https://cloud.umami.is https://gateway.umami.is https://challenges.cloudflare.com",
  "frame-src https://checkout.paystack.com https://standard.paystack.co https://accounts.google.com https://challenges.cloudflare.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self' https://checkout.paystack.com",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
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
  tunnelRoute: "/monitoring", // also SENTRY_TUNNEL in src/proxy.ts (its POST check lets this through)
  silent: true,
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
});
