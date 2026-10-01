import "server-only";

import { cookies } from "next/headers";

import { env } from "@/env";

/**
 * Session cookies. The Django bearer token lives here and nowhere else - 
 * httpOnly, so no client JS (or XSS payload) can read it.
 *
 * Two cookies because the API defines two bearer schemes: a staff member and a
 * customer can be signed in in the same browser without clobbering each other.
 *
 * Both token types slide on an inactivity window server-side (staff 8h,
 * customer 30d). The cookie mirrors that: it is sized from the `expires_at`
 * the API returns at sign-in, and re-stamped on every authenticated request
 * (see the BFF proxy's `touchSession`). A cookie can therefore never outlive
 * its token, which is what used to produce a silent 401.
 */
export const SESSION_COOKIES = {
  customer: "eka_c",
  staff: "eka_s",
} as const;

export type Principal = keyof typeof SESSION_COOKIES;

const isProduction = env.NODE_ENV === "production";

/** Fallbacks if a response ever arrives without `expires_at`. Match the
 *  backend's STAFF_SESSION_IDLE_HOURS / CUSTOMER_SESSION_DAYS. */
const FALLBACK_WINDOW_SECONDS: Record<Principal, number> = {
  staff: 8 * 60 * 60,
  customer: env.CUSTOMER_SESSION_MAX_AGE_DAYS * 24 * 60 * 60,
};

const baseCookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: "lax",
  path: "/",
} as const;

/** Read the bearer token for a principal, if the browser sent one. */
export async function getSessionToken(principal: Principal): Promise<string | undefined> {
  const store = await cookies();
  return store.get(SESSION_COOKIES[principal])?.value;
}

export async function hasSession(principal: Principal): Promise<boolean> {
  return (await getSessionToken(principal)) !== undefined;
}

/** Seconds from now until `expires_at`, floored at zero. */
function secondsUntil(expiresAt: string | undefined, principal: Principal): number {
  if (!expiresAt) return FALLBACK_WINDOW_SECONDS[principal];
  const ms = Date.parse(expiresAt) - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return FALLBACK_WINDOW_SECONDS[principal];
  return Math.floor(ms / 1000);
}

interface SetSessionOptions {
  /** `expires_at` from TokenResponse / StaffLoginResponse / ResetConfirmResponse. */
  expiresAt?: string;
  /** Customer "Keep me signed in". Unchecked → a session cookie that dies with
   *  the browser, even though the token itself would live longer. */
  remember?: boolean;
}

export async function setSession(
  principal: Principal,
  token: string,
  { expiresAt, remember = false }: SetSessionOptions = {},
): Promise<void> {
  const store = await cookies();
  const persist = principal === "staff" || remember;

  store.set(SESSION_COOKIES[principal], token, {
    ...baseCookieOptions,
    ...(persist ? { maxAge: secondsUntil(expiresAt, principal) } : {}),
  });
}

/**
 * Re-stamp the cookie's lifetime so it tracks the sliding token. Called by the
 * BFF proxy after any authenticated 2xx. No-op for a session cookie (nothing
 * to slide) or when there's no cookie to begin with.
 */
export async function touchSession(principal: Principal): Promise<void> {
  const store = await cookies();
  const existing = store.get(SESSION_COOKIES[principal]);
  if (!existing) return;

  store.set(SESSION_COOKIES[principal], existing.value, {
    ...baseCookieOptions,
    maxAge: FALLBACK_WINDOW_SECONDS[principal],
  });
}

export async function clearSession(principal: Principal): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIES[principal]);
}
