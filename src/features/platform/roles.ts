import type { Role } from "./types";

/**
 * Role permission matrix (wireframe 38): 8 areas × view / create / edit /
 * approve. The backend stores one level per area today ("none" | "view" |
 * "edit"); the full matrix is sent alongside as `permissions_matrix` (gap).
 * Pure - unit tested.
 */

export const MATRIX_AREAS = [
  { key: "campaigns", label: "Campaigns" },
  { key: "purchase_orders", label: "Purchase orders", fallback: "shipments" },
  { key: "shipments", label: "Shipments & stages" },
  { key: "orders_customers", label: "Orders & customers" },
  { key: "refunds_payouts", label: "Refunds & payouts" },
  { key: "ledger_finance", label: "Ledger & finance" },
  { key: "messaging", label: "Messaging templates" },
  { key: "settings_admin", label: "Settings & admin users" },
] as const;

export const MATRIX_ACTIONS = ["view", "create", "edit", "approve"] as const;
export type MatrixAction = (typeof MATRIX_ACTIONS)[number];
export type MatrixArea = (typeof MATRIX_AREAS)[number]["key"];
export type Matrix = Record<string, Record<MatrixAction, boolean>>;

export interface RoleWithMatrix extends Role {
  /** Requested: the full per-action matrix. */
  permissions_matrix?: Partial<Record<string, Partial<Record<MatrixAction, boolean>>>>;
  /** Requested: whether this role may move money (release, refund, payout). */
  can_move_money?: boolean;
}

const none = (): Record<MatrixAction, boolean> => ({ view: false, create: false, edit: false, approve: false });

export function isOwnerRole(role: Pick<Role, "name">): boolean {
  return /\bowner\b/i.test(role.name);
}

/** Owner and Finance may move money; everyone else is locked out by policy. */
export function isMoneyRole(role: Pick<RoleWithMatrix, "name" | "can_move_money">): boolean {
  return role.can_move_money ?? /\b(owner|finance)\b/i.test(role.name);
}

/** Cells that can never be granted to a non-money role. */
export function isMoneyCell(area: string, action: MatrixAction): boolean {
  return (area === "refunds_payouts" && action !== "view") || (area === "ledger_finance" && action === "approve");
}

export function matrixFromRole(role: RoleWithMatrix): Matrix {
  const out: Matrix = {};
  for (const a of MATRIX_AREAS) {
    const explicit = role.permissions_matrix?.[a.key];
    if (explicit) {
      out[a.key] = { ...none(), ...explicit } as Record<MatrixAction, boolean>;
      continue;
    }
    const level = role.permissions?.[a.key] ?? ("fallback" in a ? role.permissions?.[a.fallback] : undefined) ?? "none";
    out[a.key] =
      level === "edit" ? { view: true, create: true, edit: true, approve: false } : level === "view" ? { ...none(), view: true } : none();
  }
  if (isOwnerRole(role)) for (const a of MATRIX_AREAS) out[a.key] = { view: true, create: true, edit: true, approve: true };
  return out;
}

/**
 * Toggle one cell. Create/edit/approve imply view; clearing view clears the
 * row. Money cells stay off for non-money roles.
 */
export function toggleCell(matrix: Matrix, area: string, action: MatrixAction, on: boolean, moneyRole: boolean): Matrix {
  if (!moneyRole && on && isMoneyCell(area, action)) return matrix;
  const row = { ...(matrix[area] ?? none()) };
  if (action === "view" && !on) {
    return { ...matrix, [area]: none() };
  }
  row[action] = on;
  if (on) row.view = true;
  return { ...matrix, [area]: row };
}

/** The legacy one-level-per-area shape the backend stores today. */
export function triStateFromMatrix(matrix: Matrix): Record<string, "none" | "view" | "edit"> {
  const out: Record<string, "none" | "view" | "edit"> = {};
  for (const [area, row] of Object.entries(matrix)) {
    out[area] = row.create || row.edit || row.approve ? "edit" : row.view ? "view" : "none";
  }
  // `shipments` covers both POs and shipments in the legacy shape - take the higher.
  const rank = { none: 0, view: 1, edit: 2 } as const;
  const po = out.purchase_orders;
  const sh = out.shipments;
  if (po && sh && rank[po] > rank[sh]) out.shipments = po;
  return out;
}

export function sameMatrix(a: Matrix, b: Matrix): boolean {
  return MATRIX_AREAS.every((x) => MATRIX_ACTIONS.every((act) => (a[x.key]?.[act] ?? false) === (b[x.key]?.[act] ?? false)));
}

const SHORT: Record<string, string> = {
  campaigns: "Campaigns",
  purchase_orders: "POs",
  shipments: "shipments",
  orders_customers: "orders",
  refunds_payouts: "refunds, payouts",
  ledger_finance: "Ledger",
  messaging: "messaging",
  settings_admin: "settings",
};

/** "Campaigns, POs, shipments" - the role's description when set, else its edit rights. */
export function roleSummary(role: RoleWithMatrix): string {
  if (role.description) return role.description;
  if (isOwnerRole(role)) return "All, incl. refunds & payouts";
  const m = matrixFromRole(role);
  const edits = MATRIX_AREAS.filter((a) => m[a.key]?.edit || m[a.key]?.create).map((a) => SHORT[a.key] ?? a.key);
  if (edits.length) return edits.join(", ").replace(/^./, (c) => c.toUpperCase());
  const views = MATRIX_AREAS.filter((a) => m[a.key]?.view).map((a) => SHORT[a.key] ?? a.key);
  return views.length ? `${views.join(", ")} read`.replace(/^./, (c) => c.toUpperCase()) : "No access";
}

/** Pill colour per role, as in the Admin users design. */
export function roleTone(name: string): "owner" | "info" | "good" | "neutral" | "warn" {
  if (/\bowner\b/i.test(name)) return "owner";
  if (/finance/i.test(name)) return "good";
  if (/ops|manager/i.test(name)) return "info";
  if (/warehouse/i.test(name)) return "warn";
  return "neutral";
}
