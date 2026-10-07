import "server-only";

import createClient, { type Middleware } from "openapi-fetch";

import { unstable_rethrow } from "next/navigation";

import { redirectIfTwoFactorRequired } from "./two-factor";

import { env } from "@/env";
import { getSessionToken, type Principal } from "@/lib/auth/session";

import { bufferedFetch } from "./buffered-fetch";
import { normalizeApiError, toApiError } from "./errors";
import { clientForwardHeaders } from "./forward";
import type { paths } from "./schema";

/**
 * Server-side API client. Runs in RSC, route handlers and Server Actions - 
 * the only place that talks to Django directly.
 *
 *   const api = await serverApi("customer");
 *   const { data } = await api.GET("/api/v1/shop/orders/");
 */

const BASE_URL = env.API_BASE_URL.replace(/\/$/, "");

/** Attaches the bearer token for the given principal to every request. */
function authMiddleware(principal: Principal): Middleware {
  return {
    async onRequest({ request }) {
      const token = await getSessionToken(principal);
      if (token) request.headers.set("Authorization", `Bearer ${token}`);
      return request;
    },
  };
}

/**
 * Passes the visitor's IP and user agent upstream, so the sessions and
 * sign-ins Django records carry their location and device, not ours.
 */
const forwardClient: Middleware = {
  async onRequest({ request }) {
    for (const [name, value] of Object.entries(await clientForwardHeaders())) {
      request.headers.set(name, value);
    }
    return request;
  },
};

function baseClient() {
  // bufferedFetch: send bodies with a Content-Length, never chunked (see its comment).
  return createClient<paths>({ baseUrl: BASE_URL, fetch: bufferedFetch });
}

/** Authenticated client for a principal. */
export async function serverApi(principal: Principal) {
  const client = baseClient();
  client.use(authMiddleware(principal));
  client.use(forwardClient);
  return client;
}

/**
 * Unauthenticated client, for the public shop endpoints. Doesn't forward the
 * visitor (that would read request headers and turn cacheable catalog pages
 * dynamic) - use `authApi` for sign-in flows.
 */
export function publicApi() {
  return baseClient();
}

/**
 * Unauthenticated client for the sign-in, sign-up, OTP and reset actions.
 * Forwards the visitor so the session Django mints (and the new-sign-in
 * alert) records where they really are and what they're using.
 */
export function authApi() {
  const client = baseClient();
  client.use(forwardClient);
  return client;
}

/**
 * openapi-fetch returns `{ data, error }`; most call sites want a value or a
 * throw. `unwrap` normalises the error on the way out so callers only ever
 * catch ApiError.
 */
export async function unwrap<T>(
  call: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<NonNullable<T>> {
  let result: { data?: T; error?: unknown; response: Response };
  try {
    result = await call;
  } catch (cause) {
    // Next's own control signals (dynamic rendering, redirect, notFound) are
    // thrown through here when the session cookie is read - let them through.
    unstable_rethrow(cause);
    // Server-side only: the real reason (DNS, refused, bad TLS, a non-JSON reply)
    // lands in the hosting logs; the visitor still sees the friendly message.
    console.error("[api] request to the backend failed:", cause);
    throw toApiError(cause);
  }

  if (result.error !== undefined || !result.response.ok) {
    await redirectIfTwoFactorRequired(result.response.status, result.error);
    throw normalizeApiError(result.response.status, result.error);
  }
  // On success `data` is the response body; openapi-fetch's union can still type
  // it as possibly undefined, but an error response has already thrown above.
  return result.data as NonNullable<T>;
}
