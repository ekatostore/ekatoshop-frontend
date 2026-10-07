import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

/**
 * Staff 2FA gate (backend STAFF_2FA_REQUIRED): when the API refuses a staff request with
 * "two_factor_required", send the person to set it up instead of crashing the page.
 * Recognised by its code (newer backend) or its message (older one). Never redirects
 * from the account page itself (no loop) - the proxy passes the path as x-pathname.
 */
export async function redirectIfTwoFactorRequired(status: number, body: unknown): Promise<void> {
  if (status !== 403 || !body) return;
  const b = body as { code?: unknown; detail?: unknown };
  const nested = b.detail && typeof b.detail === "object" ? (b.detail as { code?: unknown }).code : undefined;
  const text = typeof b.detail === "string" ? b.detail : "";
  if (b.code !== "two_factor_required" && nested !== "two_factor_required" && !text.includes("two-step verification")) return;
  const path = (await headers()).get("x-pathname") ?? "";
  if (path.startsWith("/ops/account") || !path.startsWith("/ops")) return;
  redirect("/ops/account?setup=2fa");
}
