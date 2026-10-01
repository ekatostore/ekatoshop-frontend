import "server-only";

import { redirect } from "next/navigation";

import { isApiError } from "@/lib/api/errors";
import { publicApi, serverApi, unwrap } from "@/lib/api/server";

import type { StaffMe } from "./permissions";

/**
 * Server-side staff session helpers. `getStaffMe` bootstraps the console;
 * `requireStaffMe` is the guard console pages call - it turns a dead session
 * into the "Session expired" screen rather than a thrown error. Per-area
 * gating is the page's job: `if (!can(me, area)) redirect("/ops/no-access")`.
 */

export async function getStaffMe(): Promise<StaffMe> {
  const api = await serverApi("staff");
  return (await unwrap(api.GET("/api/v1/auth/staff/me/"))) as StaffMe;
}

export async function requireStaffMe(): Promise<StaffMe> {
  try {
    return await getStaffMe();
  } catch (error) {
    if (isApiError(error) && error.isSessionEnded) redirect("/ops/session-expired");
    throw error;
  }
}

export interface InvitePreview {
  email: string;
  role: { id: string; name: string };
  invited_by: { full_name: string; email: string } | null;
  expires_at: string;
  status: string;
}

/** Public invite preview. Returns null on an invalid/expired token (404). */
export async function getInvitePreview(token: string): Promise<InvitePreview | null> {
  try {
    return (await unwrap(
      publicApi().GET("/api/v1/auth/staff/invite/{token}/", {
        params: { path: { token } },
      }),
    )) as InvitePreview;
  } catch (error) {
    if (isApiError(error) && error.status === 404) return null;
    throw error;
  }
}
