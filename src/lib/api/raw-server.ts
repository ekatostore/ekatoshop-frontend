import "server-only";

import { unstable_rethrow } from "next/navigation";

import { redirectIfSessionEnded } from "./session-redirect";
import { redirectIfTwoFactorRequired } from "./two-factor";

import { env } from "@/env";
import { getSessionToken, type Principal } from "@/lib/auth/session";

import { normalizeApiError, toApiError } from "./errors";
import { clientForwardHeaders } from "./forward";

/**
 * Server-side twin of `rawJson` - same purpose (endpoints not yet in the
 * generated schema), same rule: temporary. Talks to Django directly with the
 * principal's bearer token.
 */
export async function rawServerJson<T>(
  principal: Principal,
  path: string,
  init?: RequestInit & { query?: Record<string, string | number | undefined> },
): Promise<T> {
  const { query, ...rest } = init ?? {};
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }
  const qs = search.toString();
  const token = await getSessionToken(principal);
  const forwarded = await clientForwardHeaders();
  const base = env.API_BASE_URL.replace(/\/$/, "");

  const response = await fetch(`${base}${path}${qs ? `?${qs}` : ""}`, {
    ...rest,
    cache: "no-store",
    headers: {
      Accept: "application/json",
      ...forwarded,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(rest.body ? { "Content-Type": "application/json" } : {}),
      ...rest.headers,
    },
  });

  if (!response.ok) {
    const body: unknown = response.status === 403 ? await response.json().catch(() => undefined) : undefined;
    await redirectIfTwoFactorRequired(response.status, body);
    await redirectIfSessionEnded(response.status, principal);
    throw new Error(`${response.status} ${response.statusText}`);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/**
 * Same as `rawServerJson`, but a non-2xx response becomes a proper `ApiError`
 * (DRF body parsed: `code`, `detail`, field errors) so server actions can
 * surface the backend's own message. Use for write calls to endpoints that
 * aren't in the generated schema yet.
 */
export async function rawServerCall<T>(
  principal: Principal,
  path: string,
  init?: RequestInit & { query?: Record<string, string | number | undefined> },
): Promise<T> {
  const { query, ...rest } = init ?? {};
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }
  const qs = search.toString();
  const token = await getSessionToken(principal);
  const forwarded = await clientForwardHeaders();
  const base = env.API_BASE_URL.replace(/\/$/, "");

  let response: Response;
  try {
    response = await fetch(`${base}${path}${qs ? `?${qs}` : ""}`, {
      ...rest,
      cache: "no-store",
      headers: {
        Accept: "application/json",
      ...forwarded,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(rest.body ? { "Content-Type": "application/json" } : {}),
        ...rest.headers,
      },
    });
  } catch (cause) {
    // Next's own control signals (dynamic rendering, redirect, notFound) are
    // thrown through here when the session cookie is read - let them through.
    unstable_rethrow(cause);
    console.error("[api] request to the backend failed:", cause);
    throw toApiError(cause);
  }

  if (!response.ok) {
    let body: unknown = undefined;
    try {
      body = await response.json();
    } catch {
      body = undefined;
    }
    await redirectIfTwoFactorRequired(response.status, body);
    await redirectIfSessionEnded(response.status, principal);
    throw normalizeApiError(response.status, body);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}
