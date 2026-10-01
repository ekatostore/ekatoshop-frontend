import Link from "next/link";

import { getPublicConfig } from "@/features/auth/public-info";
import { fetchAllOrders, fetchOrderCounts, fetchOrderGroup, fetchTrackingX } from "@/features/account/server";
import { OrderList } from "@/features/orders/components/order-list";
import { orderCard } from "@/features/orders/order-cards";
import { groupCounts, heldTotal, ORDER_GROUPS, orderGroup, type OrderGroup } from "@/features/orders/order-view";
import { EmptyNote } from "@/features/shop/components/empty-note";
import { fetchCampaign } from "@/features/shop/queries";
import { fetchCatalog } from "@/features/shop/server";
import { cn } from "@/lib/cn";

export const dynamic = "force-dynamic";
export const metadata = { title: "My orders" };

const EMPTY: Record<OrderGroup, { title: string; body: string }> = {
  open: { title: "No open orders", body: "Join a group buy and it shows up here while the group fills." },
  in_transit: { title: "Nothing on the way yet", body: "Orders appear here once their container ships." },
  completed: { title: "No delivered orders yet", body: "Delivered orders and receipts live here." },
  refunds: { title: "No refunds", body: "If a group misses its target or you cancel, the refund shows here." },
};

/** My orders (designs: desktop + mobile). Tabs: Open · In transit · Completed · Refunds. */
export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const requested = (await searchParams).tab;
  const tab: OrderGroup = ORDER_GROUPS.some((g) => g.key === requested) ? (requested as OrderGroup) : "open";
  const serverNow = new Date().toISOString();
  const now = new Date(serverNow);
  // Grouped by the API (A3); if counts can't be read, fall back to fetching everything and grouping here.
  const [countsApi, shownApi, openApi, { campaigns }, config] = await Promise.all([
    fetchOrderCounts(),
    fetchOrderGroup(tab).catch(() => null),
    tab === "open" ? Promise.resolve(null) : fetchOrderGroup("open").catch(() => null),
    fetchCatalog(),
    getPublicConfig(),
  ]);
  const all = countsApi && shownApi ? null : await fetchAllOrders();
  const counts = countsApi ?? groupCounts(all ?? []);
  const shown = shownApi ?? (all ?? []).filter((o) => orderGroup(o) === tab);
  const open = tab === "open" ? shown : (openApi ?? (all ?? []).filter((o) => orderGroup(o) === "open"));
  const held = heldTotal(open);

  const byId = new Map(campaigns.map((c) => [c.id, c]));
  const needCampaign = [...new Set(shown.filter((o) => !byId.has(o.campaign)).map((o) => o.campaign))].slice(0, 10);
  const extra = await Promise.all(needCampaign.map((id) => fetchCampaign(id).catch(() => null)));
  for (const c of extra) if (c) byId.set(c.id, c);
  const tracking = new Map(await Promise.all(shown.filter((o) => o.status === "in_transit").slice(0, 10).map(async (o) => [o.id, await fetchTrackingX(o.id)] as const)));
  const cards = shown.map((o) => orderCard(o, { campaign: byId.get(o.campaign) ?? null, tracking: tracking.get(o.id) ?? null, refundDays: config.cancelRefundDays, now }));

  const heldLine = held.amount > 0 ? `₵${Math.round(held.amount).toLocaleString("en-GH")} held across ${held.campaigns} open campaign${held.campaigns === 1 ? "" : "s"}` : "Nothing held right now";

  return (
    <div className="flex flex-col gap-4">
      <header className="-mx-4 -mt-5 flex flex-col gap-3 border-border-hairline border-b bg-surface px-4 pt-[calc(env(safe-area-inset-top)+1rem)] md:mx-0 md:mt-0 md:flex-row md:items-end md:justify-between md:border-0 md:bg-transparent md:p-0">
        <div>
          <h1 className="font-bold text-display-lg lg:text-[1.6rem] text-ink leading-8">My orders</h1>
          <p className="text-body text-secondary-text">
            {heldLine}
            <span className="hidden md:inline"> · cancel free until a target is met</span>
          </p>
        </div>
        <nav aria-label="Order status" className="hide-scrollbar -mx-4 flex gap-5 overflow-x-auto overflow-y-hidden px-4 md:mx-0 md:gap-6 md:px-0">
          {ORDER_GROUPS.map((g) => {
            const on = g.key === tab;
            return (
              <Link
                key={g.key}
                href={g.key === "open" ? "/orders" : `/orders?tab=${g.key}`}
                scroll={false}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "-mb-px shrink-0 border-b-2 pb-2.5 font-semibold text-body transition-colors md:pb-1.5",
                  on ? "border-ink text-ink md:border-accent" : "border-transparent text-muted hover:text-ink",
                  g.key === "refunds" && counts.refunds > 0 && !on && "text-danger",
                )}
              >
                {g.label} {counts[g.key]}
              </Link>
            );
          })}
        </nav>
      </header>
      {cards.length ? <OrderList cards={cards} serverNow={serverNow} /> : <EmptyNote title={EMPTY[tab].title} body={EMPTY[tab].body} action={tab === "open" ? { href: "/live", label: "Browse live campaigns" } : undefined} />}
    </div>
  );
}
