import "server-only";

import { redirect } from "next/navigation";

import {
  can,
  type PermissionAction,
  type PermissionArea,
  type StaffMe,
} from "@/features/auth/permissions";
import { requireStaffMe } from "@/features/auth/staff-session";

/**
 * Console page guard: proves a live session (→ session-expired on 401) and the
 * area permission (→ no-access on 403). Returns `me` so the page can tailor
 * itself - e.g. hide a "New campaign" button unless `can(me, area, "create")`.
 */
export async function guardArea(
  area: PermissionArea,
  action: PermissionAction = "view",
): Promise<StaffMe> {
  const me = await requireStaffMe();
  if (!can(me, area, action)) redirect("/ops/no-access");
  return me;
}
