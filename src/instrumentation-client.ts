/**
 * Sentry in the browser. Off until NEXT_PUBLIC_SENTRY_DSN is set (it's built
 * into the pages, so set it before the build). No session replay and no
 * performance tracing: errors only - private, and well inside the free plan.
 */
import * as Sentry from "@sentry/nextjs";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  dsn,
  enabled: Boolean(dsn) && process.env.NODE_ENV === "production",
  environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ?? "production",
  tracesSampleRate: 0,
  // Bots that run our pages outside a real browser (e.g. Deno-based crawlers: frames like
  // "ext:core/..." or "<obscura:...>") hit errors no visitor can - don't report those.
  beforeSend(event) {
    const frames = event.exception?.values?.flatMap((v) => v.stacktrace?.frames ?? []) ?? [];
    if (frames.some((f) => /^ext:|obscura/i.test(f.filename ?? ""))) return null;
    return event;
  },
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

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
