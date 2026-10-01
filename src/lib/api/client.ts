"use client";

import createClient from "openapi-fetch";

import { normalizeApiError, toApiError } from "./errors";
import type { paths } from "./schema";

/**
 * Browser client. Points at our own origin, never at Django: the catch-all
 * route handler in app/api/v1/[...path] forwards the request with the bearer
 * token from the httpOnly cookie. Same generated types on both sides.
 */
export const api = createClient<paths>({ baseUrl: "" });

/** Same contract as the server-side `unwrap` - value or ApiError. */
export async function unwrap<T>(
  call: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<NonNullable<T>> {
  let result: { data?: T; error?: unknown; response: Response };
  try {
    result = await call;
  } catch (cause) {
    throw toApiError(cause);
  }

  if (result.error !== undefined || !result.response.ok) {
    throw normalizeApiError(result.response.status, result.error);
  }
  // On success `data` is the response body; openapi-fetch's union can still type
  // it as possibly undefined, but an error response has already thrown above.
  return result.data as NonNullable<T>;
}
