import { isMoneyRole, isOwnerRole, type RoleWithMatrix } from "./roles";

/**
 * Settings → Users → Sessions: see where a colleague is signed in and end
 * those sessions (GET/DELETE auth/staff/users/{id}/sessions/…, POST
 * …/revoke-all/). Viewing needs settings_admin view, ending needs edit.
 * Pure - unit tested.
 */

export const staffSessionsPath = (userId: string) => `/api/v1/auth/staff/users/${encodeURIComponent(userId)}/sessions/`;

export const staffSessionPath = (userId: string, sessionId: string) =>
  `${staffSessionsPath(userId)}${encodeURIComponent(sessionId)}/`;

export const staffRevokeAllPath = (userId: string) => `${staffSessionsPath(userId)}revoke-all/`;

/**
 * Only an Owner can sign out an Owner or a money role (Owner / Finance). The
 * backend enforces this; the console uses it to explain rather than offer a
 * button that would be refused.
 */
export function sessionsProtected(
  target: Pick<RoleWithMatrix, "name" | "can_move_money"> | null | undefined,
  viewerIsOwner: boolean,
): boolean {
  if (viewerIsOwner || !target?.name) return false;
  return isOwnerRole(target) || isMoneyRole(target);
}

/** The count revoke-all reports, whichever key the backend uses. */
export function revokedCount(body: unknown): number | null {
  if (!body || typeof body !== "object") return null;
  for (const key of ["revoked", "sessions_revoked", "count"]) {
    const value = (body as Record<string, unknown>)[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
  }
  return null;
}
