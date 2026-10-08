import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { CUSTOMER_PROTECTED, STAFF_PROTECTED } from "@/lib/auth/protected-routes";

/**
 * A 401 means the session ended (signed out elsewhere, expired, revoked) while its cookie
 * is still in the browser. On a signed-in page, send the person to sign in again instead of
 * crashing the page:
 *   customer -> /login?expired=1&next=<this page>  (the proxy drops the dead cookie there)
 *   staff    -> /ops/session-expired               (the proxy drops the dead cookie there)
 * Public pages are left alone (a stale cookie on the home page redirects nobody). The proxy
 * passes the page as x-pathname / x-return-to.
 */
export async function redirectIfSessionEnded(status: number, principal: "customer" | "staff"): Promise<void> {
  if (status !== 401) return;
  const h = await headers();
  const path = h.get("x-pathname") ?? "";
  if (principal === "staff") {
    if (STAFF_PROTECTED.test(path)) redirect("/ops/session-expired");
    return;
  }
  if (CUSTOMER_PROTECTED.test(path)) {
    redirect(`/login?expired=1&next=${encodeURIComponent(h.get("x-return-to") ?? path)}`);
  }
}
