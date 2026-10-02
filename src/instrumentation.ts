/**
 * Next.js instrumentation: starts Sentry for the server and edge runtimes, and
 * reports errors thrown while rendering on the server (onRequestError) - like
 * the order-page crash that only showed a digest in the browser.
 */
import * as Sentry from "@sentry/nextjs";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") await import("../sentry.server.config");
  if (process.env.NEXT_RUNTIME === "edge") await import("../sentry.edge.config");
}

export const onRequestError = Sentry.captureRequestError;
