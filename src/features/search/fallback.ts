import { adminOrderPill } from "@/features/ops-orders/format";
import type { AdminOrder } from "@/features/ops-orders/types";
import { rawJson } from "@/lib/api/raw";
import { formatWhole } from "@/lib/format/money";
import { formatNational } from "@/lib/format/phone";

import { GROUP_LABELS, GROUP_ORDER, type SearchGroup, type SearchHit, type SearchResults } from "./types";

/**
 * Federated search over the endpoints that exist today, used while
 * GET /api/v1/ops/search/ isn't live. Each group is independent: a 403
 * (the viewer's role doesn't cover it) or any failure just drops that group.
 *
 * Limits versus the real endpoint: order search matches the order code only
 * (no name/phone), and there is no staff payments list, so "Transactions"
 * stays empty. Both are in the API gap list.
 */

const PER_GROUP = 5;

interface Page<T> {
  count: number;
  results: T[];
}

type Row = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));

async function group<T>(
  key: SearchGroup,
  path: string,
  q: string,
  signal: AbortSignal,
  map: (row: T) => SearchHit,
): Promise<SearchResults["groups"][number] | null> {
  try {
    const page = await rawJson<Page<T>>(path, { query: { search: q }, signal });
    if (!page?.results?.length) return null;
    return { group: key, label: GROUP_LABELS[key], total: page.count, hits: page.results.slice(0, PER_GROUP).map(map) };
  } catch {
    return null;
  }
}

export async function federatedSearch(q: string, signal: AbortSignal): Promise<SearchResults> {
  const started = Date.now();
  const settled = await Promise.all([
    group<Row>("customers", "/api/v1/engagement/customers/", q, signal, (c) => ({
      id: str(c.id),
      title: str(c.full_name) || formatNational(str(c.phone)),
      subtitle: [
        formatNational(str(c.phone)),
        `${str(c.order_count) || 0} orders`,
        Number(c.held_funds) > 0 ? `₵${formatWhole(str(c.held_funds))} held` : null,
      ]
        .filter(Boolean)
        .join(" · "),
      href: `/ops/customers/${str(c.id)}`,
    })),
    group<AdminOrder>("orders", "/api/v1/orders/", q, signal, (o) => {
      const pill = adminOrderPill(o);
      const name = o.product_title || o.campaign_title || "Order";
      return {
        id: o.id,
        code: o.code,
        title: `${name}${o.campaign_code ? ` #${o.campaign_code}` : ""} · ${o.quantity}u`,
        status: pill.label,
        status_tone: pill.tone,
        href: `/ops/orders/${o.id}`,
      };
    }),
    group<Row>("campaigns", "/api/v1/campaigns/campaigns/", q, signal, (c) => ({
      id: str(c.id),
      code: `#${str(c.code)}`,
      title: str(c.title),
      subtitle: `${str(c.committed_units)} / ${str(c.moq_target)} units`,
      status: str(c.status).replace(/_/g, " "),
      status_tone: "neutral",
      href: `/ops/campaigns/${str(c.id)}`,
    })),
    group<Row>("products", "/api/v1/catalog/products/", q, signal, (p) => ({
      id: str(p.id),
      code: str(p.sku_code),
      title: str(p.title),
      subtitle: str(p.category_name) || undefined,
      href: `/ops/catalog/products/${str(p.id)}`,
    })),
    group<Row>("suppliers", "/api/v1/catalog/suppliers/", q, signal, (s) => ({
      id: str(s.id),
      title: str(s.company_name),
      subtitle: [str(s.city), str(s.country)].filter(Boolean).join(", ") || undefined,
      href: `/ops/catalog?tab=suppliers&search=${encodeURIComponent(str(s.company_name))}`,
    })),
    group<Row>("purchase_orders", "/api/v1/fulfillment/purchase-orders/", q, signal, (p) => ({
      id: str(p.id),
      code: str(p.code),
      title: `${str(p.supplier_name)} · ${str(p.units)}u`,
      subtitle: p.campaign_code ? `#${str(p.campaign_code)} ${str(p.campaign_title)}` : undefined,
      status: str(p.stage).replace(/_/g, " "),
      status_tone: "neutral",
      href: `/ops/fulfillment/purchase-orders/${str(p.id)}`,
    })),
    group<Row>("shipments", "/api/v1/fulfillment/shipments/", q, signal, (s) => ({
      id: str(s.id),
      code: str(s.code),
      title: [str(s.route_origin), str(s.route_destination)].filter(Boolean).join(" → ") || str(s.mode),
      subtitle: `${str(s.order_count) || 0} orders`,
      status: str(s.current_stage).replace(/_/g, " "),
      status_tone: "info",
      href: `/ops/fulfillment/shipments/${str(s.id)}`,
    })),
  ]);
  const groups = settled
    .filter((g): g is NonNullable<typeof g> => g !== null)
    .sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group));
  return { groups, took_ms: Date.now() - started };
}
