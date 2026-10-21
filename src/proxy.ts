import { type NextRequest, NextResponse } from "next/server";

import { CUSTOMER_PROTECTED, STAFF_PROTECTED } from "@/lib/auth/protected-routes";
import { SESSION_COOKIES } from "@/lib/auth/session";
import { canonicalRedirect } from "@/lib/canonical-host";

/**
 * Next 16's successor to middleware.ts (re-exported by src/middleware.ts on 15).
 *
 * Two optimistic gates, keyed only on cookie presence (the authoritative check
 * is the Django 401 in the data layer):
 *   1. Signed-out → kept out of protected shells.
 *   2. Signed-in  → kept OFF the auth screens. Typing /login (or /ops/login)
 *      into the address bar when you already have a session bounces you back
 *      into the app instead of showing a sign-in form.
 */

// STAFF_PROTECTED / CUSTOMER_PROTECTED live in lib/auth/protected-routes (shared with the
// server data helpers that redirect when a session has ended).

/** Staff auth-entry screens - pointless once you hold a staff session. */
const STAFF_AUTH = /^\/ops\/(login|forgot-password|reset)(\/|$)/;

/** Customer auth-entry screens - pointless once you hold a customer session. */
const CUSTOMER_AUTH = /^\/(login|signup|verify|forgot-password|google)(\/|$)/;

/** Referral codes from shared links (`?ref=AMA-2K4P`), remembered 30 days for sign-up (A15). */
const REF_CODE = /^[A-Za-z0-9-]{3,32}$/;

export function proxy(request: NextRequest): NextResponse {
  const response = route(request);
  const ref = request.nextUrl.searchParams.get("ref");
  if (ref && REF_CODE.test(ref) && !request.cookies.get("eka_ref")) {
    response.cookies.set("eka_ref", ref.toUpperCase(), { maxAge: 30 * 24 * 3600, path: "/", sameSite: "lax", httpOnly: true, secure: request.nextUrl.protocol === "https:" });
  }
  return response;
}

// Pages are only ever fetched (GET/HEAD). A POST to a page is a server action ONLY when it
// carries the Next-Action header; anything else (bots/scanners posting junk) would make
// Next.js try to parse a form and crash ("Failed to parse body as FormData"). The API proxy
// (/api/...) takes real POSTs and is left alone.
const PAGE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
// Sentry's error reports POST to this tunnel (next.config.ts -> tunnelRoute; keep them the
// same). Sentry wraps this middleware, so the matcher's exclusion alone isn't enough.
const SENTRY_TUNNEL = "/monitoring";

function route(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl;

  if (
    !PAGE_METHODS.has(request.method) &&
    !pathname.startsWith("/api/") &&
    pathname !== SENTRY_TUNNEL &&
    !pathname.startsWith(`${SENTRY_TUNNEL}/`) &&
    !request.headers.has("next-action")
  ) {
    return new NextResponse(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  }

  // Session expired: the staff cookie is still in the browser but dead on the server. Delete
  // it here, or "Sign in again" -> /ops/login would see a cookie, bounce to /ops, and loop
  // straight back to this page.
  if (pathname === "/ops/session-expired") {
    const response = NextResponse.next();
    response.cookies.delete(SESSION_COOKIES.staff);
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return response;
  }

  // 0 - Everyone on the real address: *.onrender.com and the old ekatostore.co -> https://ekatostore.com (same path).
  const canonical = canonicalRedirect(
    request.headers.get("x-forwarded-host") ?? request.headers.get("host"),
    pathname,
    search,
    process.env.NEXT_PUBLIC_APP_URL,
  );
  if (canonical) return NextResponse.redirect(canonical, 308);
  const hasStaff = request.cookies.has(SESSION_COOKIES.staff);
  const hasCustomer = request.cookies.has(SESSION_COOKIES.customer);

  // Session ended (a page got a 401): drop the dead customer cookie, and DON'T bounce the
  // login page back into the app - or it would loop straight back here.
  if (pathname === "/login" && request.nextUrl.searchParams.get("expired") === "1") {
    const response = NextResponse.next();
    response.cookies.delete(SESSION_COOKIES.customer);
    return response;
  }

  // 2 ─ Already signed in → send auth screens back into the app.
  if (hasStaff && STAFF_AUTH.test(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/ops";
    url.search = "";
    return NextResponse.redirect(url);
  }
  if (hasCustomer && CUSTOMER_AUTH.test(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }

  // 1 ─ Signed out → keep out of protected shells.
  if (STAFF_PROTECTED.test(pathname)) {
    if (!hasStaff) {
      const url = request.nextUrl.clone();
      url.pathname = "/ops/login";
      url.search = `?next=${encodeURIComponent(pathname + search)}`;
      return NextResponse.redirect(url);
    }
    // The ops console is never indexed, signed in or not. x-pathname lets server code
    // know the page (the 2FA redirect skips the account page, where 2FA is set up).
    const forwarded = new Headers(request.headers);
    forwarded.set("x-pathname", pathname);
    const response = NextResponse.next({ request: { headers: forwarded } });
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return response;
  }

  if (CUSTOMER_PROTECTED.test(pathname) && !hasCustomer) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }
  if (CUSTOMER_PROTECTED.test(pathname)) {
    // Signed-in pages: tell server code which page this is, so a 401 (session ended) can
    // send the person to sign in and back here (lib/api/session-redirect).
    const forwarded = new Headers(request.headers);
    forwarded.set("x-pathname", pathname);
    forwarded.set("x-return-to", pathname + search);
    return NextResponse.next({ request: { headers: forwarded } });
  }

  return NextResponse.next();
}

export const config = {
  // /monitoring is Sentry's tunnel (error reports) - never redirect or gate it.
  matcher: ["/((?!monitoring|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|svg|webp|avif)$).*)"],
};
