/**
 * Staff permission model, client-safe so both server guards and console UI can
 * read it. Shape mirrors `StaffMeResponse.permissions`: an area maps to the four
 * action flags. A superuser bypasses the matrix; money movement is its own
 * role-name-gated flag on the backend, surfaced here as `can_move_money`.
 */

export const PERMISSION_AREAS = [
  "campaigns",
  "purchase_orders",
  "shipments",
  "orders_customers",
  "refunds_payouts",
  "ledger_finance",
  "messaging",
  "settings_admin",
] as const;

export type PermissionArea = (typeof PERMISSION_AREAS)[number];
export type PermissionAction = "view" | "create" | "edit" | "approve";

export interface StaffMe {
  /** Two-step verification must be set up before using Ops (STAFF_2FA_REQUIRED). */
  two_factor_required?: boolean;
  /** Profile photo; null → initials. */
  avatar_url?: string | null;
  id: string;
  email: string;
  full_name: string;
  role: string | null;
  is_superuser: boolean;
  two_factor_enabled: boolean;
  can_move_money: boolean;
  permissions: Partial<Record<PermissionArea, Partial<Record<PermissionAction, boolean>>>>;
}

/** Can this staff member take `action` in `area`? Superuser ⇒ always. */
export function can(
  me: StaffMe,
  area: PermissionArea,
  action: PermissionAction = "view",
): boolean {
  if (me.is_superuser) return true;
  return Boolean(me.permissions?.[area]?.[action]);
}

/** The money guard the ops console uses to hide Issue-PO / refunds / sweep. */
export function canMoveMoney(me: StaffMe): boolean {
  return me.is_superuser || me.can_move_money;
}

/** Areas the person can at least see - drives which console nav items render. */
export function visibleAreas(me: StaffMe): PermissionArea[] {
  return PERMISSION_AREAS.filter((area) => can(me, area, "view"));
}
