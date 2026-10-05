/** Sentry on the server runtime (loaded by src/instrumentation.ts). Off until a DSN is set. */
import * as Sentry from "@sentry/nextjs";

const dsn = process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  dsn,
  enabled: Boolean(dsn) && process.env.NODE_ENV === "production",
  // Nothing to fix in our code: a stale tab from an older deploy, or a scanner
  // probing server actions (POSTs to /_not-found). Version skew is handled by
  // deploymentId in next.config.ts.
  ignoreErrors: [/Failed to find Server Action/],
  environment: process.env.SENTRY_ENVIRONMENT ?? "production",
  // Render sets RENDER_GIT_COMMIT: each error shows which deploy it came from.
  release: process.env.RENDER_GIT_COMMIT || undefined,
  tracesSampleRate: 0,
  // Privacy (@sentry/nextjs v11): with dataCollection unset, v11 sends request and
  // response bodies, cookies, user info and headers - customers' form data. This is
  // Sentry's own "keep the v10 defaults" baseline: none of that is collected.
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: {
      request: { deny: ["forwarded", "-ip", "remote-", "via", "-user"] },
      response: { deny: ["forwarded", "-ip", "remote-", "via", "-user"] },
    },
    httpBodies: [],
    urlQueryParams: { deny: ["forwarded", "-ip", "remote-", "via", "-user"] },
    genAI: { inputs: false, outputs: false },
    databaseQueryData: false,
    graphQL: { document: false, variables: false },
  },
});
