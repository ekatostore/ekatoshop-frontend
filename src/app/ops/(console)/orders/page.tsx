import { subDays } from "date-fns";

import { PageLinks } from "@/components/ui";
import { can } from "@/features/auth/permissions";
import { listCampaigns } from "@/features/ops-campaigns/queries";
import { ExportOrdersButton } from "@/features/ops-orders/components/export-orders-dialog";
import { OrderFilters } from "@/features/ops-orders/components/order-filters";
import { OrderStatusTabs, type OrderTab } from "@/features/ops-orders/components/order-status-tabs";
import { OrderTable } from "@/features/ops-orders/components/order-table";
import { SavedViewsMenu } from "@/features/ops-orders/components/saved-views-menu";
import { getOperationsSummary, listAdminOrders } from "@/features/ops-orders/queries";
import type { AdminOrderQuery, OrderStatus } from "@/features/ops-orders/types";
import { guardArea } from "@/features/ops/guard";

export const metadata = { title: "Master orders" };
export const dynamic = "force-dynamic";

const STATUSES = new Set<OrderStatus>(["awaiting_moq", "ordered", "in_transit", "delivered", "cancelled"]);
const DAYS: Record<string, number> = { "7d": 7, "30d": 30, "90d": 90 };
const PAGE_SIZE = 25;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * Master orders (wireframe 13). One card: title + Saved views / Export, status
 * tabs with counts, then search + Campaign / Date / Region filters over the
 * table. Data: GET orders/ · GET platform/analytics/operations/ (tab counts) ·
 * GET campaigns/ (campaign filter options).
 */
export default async function MasterOrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const me = await guardArea("orders_customers");
  const sp = await searchParams;

  const rawStatus = first(sp.status);
  const tab: OrderTab =
    rawStatus === "refunds" ? "refunds" : rawStatus && STATUSES.has(rawStatus as OrderStatus) ? (rawStatus as OrderStatus) : "all";
  const pageParam = Number.parseInt(first(sp.page) ?? "1", 10);
  const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;
  const search = first(sp.search)?.trim();
  const campaign = first(sp.campaign);
  const region = first(sp.region);
  const dateKey = first(sp.date) ?? "30d";
  const days = DAYS[dateKey];

  const query: AdminOrderQuery = {
    page,
    ...(search ? { search } : {}),
    ...(campaign ? { campaign } : {}),
    ...(region ? { region } : {}),
    ...(days ? { created_after: subDays(new Date(), days).toISOString().slice(0, 10) } : {}),
    ...(tab === "refunds"
      ? { status: "cancelled" as const, refund_open: true }
      : tab !== "all"
        ? { status: tab }
        : {}),
  };

  const [data, summary, campaigns] = await Promise.all([
    listAdminOrders(query),
    getOperationsSummary(),
    listCampaigns({ ordering: "-created_at" }).catch(() => null),
  ]);

  const keep = (overrides: Record<string, string | null>) => {
    const q = new URLSearchParams();
    for (const key of ["search", "campaign", "region", "date", "status"]) {
      const value = first(sp[key]);
      if (value) q.set(key, value);
    }
    for (const [key, value] of Object.entries(overrides)) {
      if (value === null) q.delete(key);
      else q.set(key, value);
    }
    const s = q.toString();
    return s ? `/ops/orders?${s}` : "/ops/orders";
  };

  const exportQuery = new URLSearchParams();
  if (query.status) exportQuery.set("status", query.status);
  if (campaign) exportQuery.set("campaign", campaign);
  if (query.created_after) exportQuery.set("created_after", query.created_after);

  const campaignOptions = (campaigns?.results ?? []).map((c) => ({
    value: c.id,
    label: `${c.product_title || c.title} #${c.code}`,
  }));
  const totalPages = Math.max(1, Math.ceil(data.count / PAGE_SIZE));

  return (
    <section className="overflow-hidden rounded-card border border-border-card bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <h1 className="font-bold text-heading text-ink">Master orders</h1>
        <div className="flex items-center gap-2">
          <SavedViewsMenu />
          <ExportOrdersButton rows={data.count} filterQuery={exportQuery.toString()} canPii={can(me, "orders_customers", "edit")} />
        </div>
      </header>

      <div className="border-border-hairline border-y">
        <OrderStatusTabs
          active={tab}
          summary={summary}
          hrefFor={(t) => keep({ status: t === "all" ? null : t, page: null })}
        />
      </div>

      <div className="flex flex-col gap-3 bg-background-desktop p-4 sm:p-5">
        <OrderFilters campaigns={campaignOptions} />
        <OrderTable orders={data.results} />
        {data.count > 0 ? (
          <div className="flex items-center justify-between gap-3 px-1">
            <span className="font-mono text-caption text-secondary-text">
              Showing {data.results.length} of {data.count.toLocaleString("en-GH")}
            </span>
            <PageLinks page={page} totalPages={totalPages} hrefFor={(p) => keep({ page: String(p) })} />
          </div>
        ) : null}
      </div>
    </section>
  );
}
