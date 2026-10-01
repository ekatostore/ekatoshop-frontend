/**
 * Where to land after signing in. The `next` param comes from the URL (set by
 * the route guard), so it must be treated as untrusted: only a same-origin
 * absolute path is allowed through, never a protocol-relative "//evil.com" or
 * an absolute URL. Anything else falls back to the home page.
 */

const CUSTOMER_HOME = "/";
const STAFF_HOME = "/ops";

function isSafePath(value: string): boolean {
  return value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\");
}

export function safeNext(
  next: string | string[] | undefined,
  principal: "customer" | "staff" = "customer",
): string {
  const home = principal === "staff" ? STAFF_HOME : CUSTOMER_HOME;
  const value = Array.isArray(next) ? next[0] : next;
  if (!value) return home;
  return isSafePath(value) ? value : home;
}

/** First value of a possibly-repeated search param. */
export function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
