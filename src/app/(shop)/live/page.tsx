import type { Metadata } from "next";
import { Search } from "lucide-react";
import Link from "next/link";

import { Wordmark } from "@/features/home/components/logo";
import { applyCatalog, catalogHref, parseCatalogQuery } from "@/features/shop/catalog";
import { ghs } from "@/features/shop/campaign-math";
import { SortSelect } from "@/features/shop/components/catalog-controls";
import { FilterPanel, SidebarCard } from "@/features/shop/components/catalog-filters";
import { CampaignResults } from "@/features/shop/components/campaign-ui";
import { EmptyNote } from "@/features/shop/components/empty-note";
import { NotificationBell } from "@/features/shop/components/notification-bell";
import { fetchCatalog, fetchCategoryList, fetchShopSummary, fetchUnreadCount } from "@/features/shop/server";
import { getPublicConfig } from "@/features/auth/public-info";
import { cn } from "@/lib/cn";
import { pageMetadata } from "@/lib/seo";
import { InstallApp } from "@/components/pwa/install-app";

export const dynamic = "force-dynamic";

const TABS = [
  { label: "All", patch: { status: [], sort: "closest" as const }, match: (s: string[], sort: string) => s.length === 0 && sort !== "new" },
  { label: "Near MOQ", patch: { status: ["near_moq" as const] }, match: (s: string[]) => s.length === 1 && s[0] === "near_moq" },
  { label: "Closing soon", patch: { status: ["closing_24h" as const] }, match: (s: string[]) => s.length === 1 && s[0] === "closing_24h" },
  { label: "New", patch: { status: [], sort: "new" as const }, match: (s: string[], sort: string) => s.length === 0 && sort === "new" },
];

/** Live group buys - the campaign feed (designs: home feed desktop · card anatomy B mobile). Moved from / when the marketing homepage arrived. */
export const metadata: Metadata = pageMetadata({
  title: "Live group buys in Ghana",
  description:
    "Group buys open now in Ghana: phones, laptops and appliances at import prices. Join before the deadline - full refund if the group doesn’t fill.",
  path: "/live",
});

export default async function LiveFeedPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const serverNow = new Date().toISOString();
  const [{ campaigns, ok }, categories, summary, config, unread] = await Promise.all([fetchCatalog(), fetchCategoryList(), fetchShopSummary(), getPublicConfig(), fetchUnreadCount()]);
  const query = parseCatalogQuery(sp);
  const result = applyCatalog(campaigns, query, { now: new Date(serverNow), categories });
  const filtered = query.status.length > 0 || Boolean(query.category) || query.priceMax !== null || query.priceMin !== null;

  return (
    <>
      {/* Phone header: brand + (signed in) your money at a glance */}
      <div className="-mx-4 -mt-5 mb-1 bg-nav px-4 pt-[calc(env(safe-area-inset-top)+0.9rem)] pb-4 text-on-solid lg:hidden">
        <div className="flex items-center justify-between">
          <Wordmark className="text-heading" />
          <div className="flex gap-2">
            <Link href="/search" aria-label="Search" className="grid size-9 place-items-center rounded-btn bg-on-solid/10"><Search className="size-4" aria-hidden /></Link>
            <NotificationBell unread={unread} className="size-9 bg-on-solid/10 [&>span]:ring-nav" />
          </div>
        </div>
        {summary ? (
          <dl className="mt-3 grid grid-cols-2 gap-2.5">
            <div className="flex flex-col-reverse rounded-box bg-on-solid/[0.08] px-3.5 py-2.5">
              <dt className="text-caption text-nav-fg">Your open commitments</dt>
              <dd className="font-bold font-mono text-heading tabular-nums">{summary.open_commitments}</dd>
            </div>
            <Link href="/orders" className="flex flex-col-reverse rounded-box bg-on-solid/[0.08] px-3.5 py-2.5">
              <span className="text-caption text-nav-fg">Held for you</span>
              <span className="font-bold font-mono text-heading tabular-nums">{ghs(Number(summary.funds_held_ghs))}</span>
            </Link>
          </dl>
        ) : (
          <p className="mt-1 text-body text-nav-fg">Buy together. Pay import prices.</p>
        )}
      </div>
      <nav aria-label="Feed" className="-mx-4 mb-3 flex gap-5 overflow-x-auto border-border-hairline border-b bg-surface px-4 lg:hidden">
        {TABS.map((t) => {
          const on = t.match(query.status, query.sort);
          return (
            <Link key={t.label} href={catalogHref("/live", { ...query, category: null, priceMin: null, priceMax: null, deliveryDays: null }, t.patch)} aria-current={on ? "page" : undefined} scroll={false} className={cn("-mb-px shrink-0 border-b-2 py-3 font-semibold text-body transition-colors", on ? "border-ink text-ink" : "border-transparent text-muted")}>
              {t.label}
              {t.label === "Near MOQ" ? <span className="ml-1 text-muted">{result.facets.status.near_moq}</span> : t.label === "Closing soon" ? <span className="ml-1 text-muted">{result.facets.status.closing_24h}</span> : null}
            </Link>
          );
        })}
      </nav>

      <div className="grid gap-6 lg:grid-cols-[250px_minmax(0,1fr)]">
        <SidebarCard>
          <FilterPanel base="/live" query={query} result={result} categories={categories} showClear />
        </SidebarCard>
        <section aria-labelledby="feed-title" className="flex min-w-0 flex-col gap-4">
          <div className="hidden items-start justify-between gap-4 lg:flex">
            <div>
              <h1 id="feed-title" className="font-bold text-display-lg lg:text-[1.6rem] text-ink leading-8">
                {result.total} {filtered ? "matching" : "live"} campaign{result.total === 1 ? "" : "s"}
              </h1>
              <p className="mt-0.5 text-body text-secondary-text">Full payment is held until MOQ is confirmed. Refunded in {config.refundSlaDays} days if a campaign fails.</p>
            </div>
            <SortSelect base="/live" query={query} options={["closest", "closing", "new", "price_low", "price_high"]} />
          </div>
          <h1 className="sr-only lg:hidden">Live campaigns</h1>
          <InstallApp dismissible className="lg:hidden" />
          {!ok ? (
            <EmptyNote title="Campaigns didn’t load" body="Check your connection and pull to refresh." />
          ) : result.total === 0 ? (
            <EmptyNote title="Nothing matches right now" body="Try another filter, or see everything that’s live." action={{ href: "/live", label: "Show all campaigns" }} />
          ) : (
            <CampaignResults campaigns={result.results} serverNow={serverNow} />
          )}
        </section>
      </div>
    </>
  );
}
