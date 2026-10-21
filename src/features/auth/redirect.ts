/**
 * Where to land after signing in. The `next` param comes from the URL (set by
 * the route guard), so it must be treated as untrusted: only a same-origin
 * absolute path is allowed through, never a protocol-relative "//evil.com" or
 * an absolute URL. Anything else falls back to the home page.
 */

const CUSTOMER_HOME = "/";
const STAFF_HOME = "/ops";

const PROBE_ORIGIN = "https://same-site.invalid";

function isSafePath(value: string): boolean {
  if (!value.startsWith("/") || value.startsWith("//")) return false;
  // Browsers DELETE tab/newline from URLs and treat "\" as "/": "/\t/evil.com" and "/\\evil.com"
  // both become "//evil.com" (another site). Refuse control characters and backslashes anywhere.
  if (/[\u0000-\u001F\u007F\\]/.test(value)) return false;
  // Belt and braces: resolve it the way a browser would and require it to stay on this site.
  try {
    return new URL(value, PROBE_ORIGIN).origin === PROBE_ORIGIN;
  } catch {
    return false;
  }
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
