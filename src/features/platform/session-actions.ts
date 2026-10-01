"use server";

import type { ActionError, ActionResult } from "@/features/auth/types";
import { toApiError } from "@/lib/api/errors";
import { rawServerCall } from "@/lib/api/raw-server";

import { revokedCount, staffRevokeAllPath, staffSessionPath } from "./staff-sessions";

/**
 * Ending a colleague's sessions (settings_admin edit). Server actions rather
 * than browser calls so a refusal carries the backend's own reason, e.g.
 * "Only an Owner can sign out an Owner". Each termination is audit-logged
 * by the backend with the session's IP and location.
 */

function fail(error: unknown): { ok: false; error: ActionError } {
  const api = toApiError(error);
  return { ok: false, error: { code: api.code, detail: api.detail } };
}

/** DELETE auth/staff/users/{id}/sessions/{session_id}/ */
export async function signOutStaffSession(userId: string, sessionId: string): Promise<ActionResult> {
  try {
    await rawServerCall("staff", staffSessionPath(userId, sessionId), { method: "DELETE" });
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

/** POST auth/staff/users/{id}/sessions/revoke-all/ - your own current session is never included. */
export async function signOutAllStaffSessions(userId: string): Promise<ActionResult<{ revoked: number | null }>> {
  try {
    const body = await rawServerCall<unknown>("staff", staffRevokeAllPath(userId), { method: "POST" });
    return { ok: true, data: { revoked: revokedCount(body) } };
  } catch (error) {
    return fail(error);
  }
}
