import "server-only";

import { redirect } from "next/navigation";

import { getSessionToken, type Principal } from "./session";

/**
 * Route-level guards for RSC pages. Cookie presence only - the data layer's
 * 401 handling is what actually proves the session is alive.
 */

function signInPath(principal: Principal, next?: string): string {
  const base = principal === "staff" ? "/ops/login" : "/login";
  return next ? `${base}?next=${encodeURIComponent(next)}` : base;
}

export async function requireSession(principal: Principal, next?: string): Promise<string> {
  const token = await getSessionToken(principal);
  if (!token) redirect(signInPath(principal, next));
  return token;
}

export const requireCustomer = (next?: string) => requireSession("customer", next);
export const requireStaff = (next?: string) => requireSession("staff", next);
