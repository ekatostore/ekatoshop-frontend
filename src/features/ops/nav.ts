import type { PermissionArea } from "@/features/auth/permissions";

/** Attention-badge colour in the sidebar. Green = actionable good news, red = needs fixing. */
export type NavBadgeTone = "good" | "bad" | "neutral";

export interface OpsNavItem {
  label: string;
  /** Full href, including any query that identifies the view (`?tab=`, `?status=`). */
  href: string;
  /** Which permission area gates it. Omitted ⇒ always visible (the dashboard). */
  area?: PermissionArea;
  /** Match the path exactly rather than as a prefix (e.g. `/ops` must not own `/ops/orders`). */
  exact?: boolean;
  /** Key into the counts map the shell receives - renders the sidebar badge. */
  badge?: keyof OpsNavCountsShape;
  badgeTone?: NavBadgeTone;
  /** Extra path prefixes this item owns (e.g. Suppliers owns `/ops/catalog/suppliers/…`). */
  match?: string[];
}

export interface OpsNavGroup {
  label: string;
  items: OpsNavItem[];
}

interface OpsNavCountsShape {
  moqReached: number;
  failedCampaigns: number;
  openRefunds: number;
  inTransit: number;
  supportUnread: number;
  /** Buyer request groups waiting on a decision. */
  productRequests: number;
}
export type OpsNavCounts = Partial<OpsNavCountsShape>;

/**
 * Console nav, grouped to match the dashboard design (CAMPAIGNS / FULFILMENT /
 * CATALOG / FINANCE / OPS). Every href below has been checked against the page
 * that owns it:
 *
 *   /ops/campaigns?status=…     → OpsCampaignsPage, status ∈ API CampaignStatusEnum
 *   /ops/campaigns/moq          → MOQ actions queue (reached MOQ, no PO yet)
 *   /ops/campaigns/failed       → Failed campaign queue (closed short, money still held)
 *   /ops/ledger/reconciliations → provider statement reconciliation
 *   /ops/fulfillment?tab=…      → "pos" (default) | "shipments"
 *   /ops/catalog?tab=…          → "products" (default) | "suppliers" | "categories"
 *   /ops/ledger?tab=…           → "overview" (default, financial summary) | "journal"
 *   /ops/settings?tab=…         → "general" (default) | "roles" | …
 *
 * Active state is resolved by `resolveActiveHref`, which considers the query
 * string - so "Shipments" lights up on `?tab=shipments` and "All campaigns"
 * steps aside when a status filter owns the view.
 */
export const OPS_NAV_GROUPS: OpsNavGroup[] = [
  {
    label: "Campaigns",
    items: [
      { label: "Dashboard", href: "/ops", exact: true },
      { label: "All campaigns", href: "/ops/campaigns", area: "campaigns" },
      { label: "Create campaign", href: "/ops/campaigns/new", area: "campaigns" },
      { label: "Requests", href: "/ops/campaigns/requests", area: "campaigns", badge: "productRequests" },
      { label: "Reviews", href: "/ops/campaigns/reviews", area: "campaigns" },
    ],
  },
  {
    label: "Fulfilment",
    items: [
      { label: "Master orders", href: "/ops/orders", area: "orders_customers" },
      {
        label: "MOQ actions",
        href: "/ops/campaigns/moq",
        area: "campaigns",
        badge: "moqReached",
        badgeTone: "good",
      },
      { label: "Purchase orders", href: "/ops/fulfillment", area: "shipments" },
      { label: "Shipments", href: "/ops/fulfillment?tab=shipments", area: "shipments" },
      {
        label: "Failed queue",
        href: "/ops/campaigns/failed",
        area: "campaigns",
        badge: "failedCampaigns",
        badgeTone: "bad",
      },
      { label: "Refunds", href: "/ops/money", area: "refunds_payouts", badge: "openRefunds", badgeTone: "neutral" },
      { label: "Approvals", href: "/ops/money/approvals", area: "refunds_payouts" },
      { label: "Daily report", href: "/ops/money/daily-report", area: "ledger_finance" },
      { label: "Disputes", href: "/ops/money/disputes", area: "ledger_finance" },
    ],
  },
  {
    label: "Catalog",
    items: [
      { label: "Products", href: "/ops/catalog", area: "campaigns" },
      { label: "Categories", href: "/ops/catalog?tab=categories", area: "campaigns" },
      { label: "Suppliers", href: "/ops/catalog?tab=suppliers", area: "campaigns", match: ["/ops/catalog/suppliers"] },
    ],
  },
  {
    label: "Finance",
    items: [
      { label: "Customers", href: "/ops/customers", area: "orders_customers" },
      { label: "Transaction ledger", href: "/ops/ledger?tab=journal", area: "ledger_finance" },
      { label: "Reconciliation", href: "/ops/ledger/reconciliations", area: "ledger_finance" },
      { label: "Financial dashboard", href: "/ops/ledger", area: "ledger_finance" },
    ],
  },
  {
    label: "Ops",
    items: [
      { label: "Support", href: "/ops/support", area: "messaging", badge: "supportUnread" },
      { label: "Messaging", href: "/ops/messaging", area: "messaging" },
      { label: "Analytics", href: "/ops/analytics", area: "ledger_finance" },
      { label: "Admin users", href: "/ops/settings/users", area: "settings_admin", match: ["/ops/settings/roles"] },
      { label: "Audit log", href: "/ops/settings/audit", area: "settings_admin" },
      { label: "Settings", href: "/ops/settings", area: "settings_admin" },
    ],
  },
];

/** Flat list, for resolving a label or group from a href. */
export const OPS_NAV: OpsNavItem[] = OPS_NAV_GROUPS.flatMap((g) => g.items);

/** Keep only what this staff member can open; drop groups left empty. */
export function filterNav(groups: OpsNavGroup[], areas: string[], isSuperuser: boolean): OpsNavGroup[] {
  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.area || isSuperuser || areas.includes(item.area)),
    }))
    .filter((group) => group.items.length > 0);
}

function splitHref(href: string): { path: string; query: URLSearchParams } {
  const [path = href, search = ""] = href.split("?");
  return { path, query: new URLSearchParams(search) };
}

/**
 * The single most specific nav item for the current URL, or null.
 * An item matches when its path matches (exactly, or as a prefix unless
 * `exact`) and every query key it carries equals the current value. Among
 * matches, query-specific items beat path-only ones, then longer paths win.
 */
export function resolveActiveHref(
  items: OpsNavItem[],
  pathname: string,
  params: URLSearchParams | { get(name: string): string | null },
): string | null {
  let best: { href: string; score: number } | null = null;
  for (const item of items) {
    const { path, query } = splitHref(item.href);
    const pathOk = item.exact ? pathname === path : pathname === path || pathname.startsWith(`${path}/`);
    if (!pathOk) continue;
    let queryOk = true;
    let keys = 0;
    query.forEach((value, key) => {
      keys += 1;
      if (params.get(key) !== value) queryOk = false;
    });
    if (!queryOk) continue;
    const score = keys * 1000 + path.length;
    if (!best || score > best.score) best = { href: item.href, score };
  }
  // Explicit path claims (`match`) outrank prefix matches on the item's own path.
  for (const item of items) {
    for (const prefix of item.match ?? []) {
      if (pathname !== prefix && !pathname.startsWith(`${prefix}/`)) continue;
      const score = 500 + prefix.length;
      if (!best || score > best.score) best = { href: item.href, score };
    }
  }
  return best?.href ?? null;
}

/** "Fulfilment / Shipments" - the breadcrumb the top bar shows when a page doesn't supply its own. */
export function navTrail(pathname: string, params: { get(name: string): string | null }): string[] {
  const href = resolveActiveHref(OPS_NAV, pathname, params);
  if (!href) return [];
  const group = OPS_NAV_GROUPS.find((g) => g.items.some((i) => i.href === href));
  const item = OPS_NAV.find((i) => i.href === href);
  return [group?.label, item?.label].filter((part): part is string => Boolean(part));
}
