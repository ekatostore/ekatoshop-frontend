/**
 * Where an audited object or an alert's subject lives in the console.
 * Audit rows and staff alerts share the backend's `target_type` vocabulary
 * (see docs/API-GAPS-NOTIFICATIONS-AUDIT.md, A7), so both screens link
 * through this one map. Pure - no React, safe on server and client.
 *
 * Types are matched loosely: case-insensitive, Django `app.model` labels
 * reduced to the model, underscores/dashes ignored. So `purchase_order`,
 * `PurchaseOrder` and `fulfillment.purchaseorder` all resolve.
 */

type RouteFor = (id: string | null, ref: string | null) => string | null;

const withId = (base: string): RouteFor => (id) => (id ? `${base}/${id}` : null);

/** Settings groups (API) → settings tabs (console). */
const SETTINGS_TAB: Record<string, string> = {
  campaign: "campaigns",
  refund: "refunds",
  money: "money",
  tax: "tax",
  notifications: "notifications",
};

const settingsRoute: RouteFor = (_id, ref) => {
  const tab = ref ? SETTINGS_TAB[ref.trim().toLowerCase()] : undefined;
  return tab ? `/ops/settings?tab=${tab}` : "/ops/settings";
};

const ROUTES: Record<string, RouteFor> = {
  campaign: withId("/ops/campaigns"),
  order: withId("/ops/orders"),
  refund: withId("/ops/money/refunds"),
  purchaseorder: withId("/ops/fulfillment/purchase-orders"),
  po: withId("/ops/fulfillment/purchase-orders"),
  shipment: withId("/ops/fulfillment/shipments"),
  customer: withId("/ops/customers"),
  supportthread: withId("/ops/support"),
  productrequest: withId("/ops/campaigns/requests"),
  support: withId("/ops/support"),
  thread: withId("/ops/support"),
  conversation: withId("/ops/support"),
  product: withId("/ops/catalog/products"),
  supplier: withId("/ops/catalog/suppliers"),
  reconciliation: withId("/ops/ledger/reconciliations"),
  reconciliationrun: withId("/ops/ledger/reconciliations"),
  role: withId("/ops/settings/roles"),
  staffrole: withId("/ops/settings/roles"),
  staffuser: () => "/ops/settings/users",
  staff: () => "/ops/settings/users",
  user: () => "/ops/settings/users",
  invite: () => "/ops/settings/users",
  staffinvite: () => "/ops/settings/users",
  exportjob: () => "/ops/settings?tab=data",
  settings: settingsRoute,
  setting: settingsRoute,
  settinggroup: settingsRoute,
};

export function normalizeTargetType(type: string | null | undefined): string {
  if (!type) return "";
  const model = type.split(".").pop() ?? type;
  return model.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** Console href for a target, or null when the type is unknown or the id is missing. */
export function targetHref(
  type: string | null | undefined,
  id: string | null | undefined,
  ref?: string | null,
): string | null {
  const route = ROUTES[normalizeTargetType(type)];
  return route ? route(id ?? null, ref ?? null) : null;
}
