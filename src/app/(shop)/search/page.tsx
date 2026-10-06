import { X } from "lucide-react";
import Link from "next/link";

import { LinkArrow } from "@/components/ui/link-arrow";
import { applyCatalog, catalogHref, parseCatalogQuery, STATUS_LABEL, toggleStatus, type CatalogQuery } from "@/features/shop/catalog";
import { FilterSheetButton, SortSelect } from "@/features/shop/components/catalog-controls";
import { FilterPanel, SidebarCard } from "@/features/shop/components/catalog-filters";
import { CampaignResults } from "@/features/shop/components/campaign-ui";
import { EmptyNote } from "@/features/shop/components/empty-note";
import { MobileSearchBar } from "@/features/shop/components/mobile-search-bar";
import { fetchCatalog, fetchCategoryList } from "@/features/shop/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Search" };

const priceLabel = (q: CatalogQuery) =>
  q.priceMax !== null && q.priceMin !== null ? `₵${q.priceMin.toLocaleString("en-GH")}–₵${q.priceMax.toLocaleString("en-GH")}` : q.priceMax !== null ? `Under ₵${q.priceMax.toLocaleString("en-GH")}` : q.priceMin !== null ? `Over ₵${q.priceMin.toLocaleString("en-GH")}` : null;

/** Search & filters (designs: desktop + mobile). */
export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const serverNow = new Date().toISOString();
  const [{ campaigns, ok }, categories] = await Promise.all([fetchCatalog(), fetchCategoryList()]);
  const query = parseCatalogQuery(sp);
  const result = applyCatalog(campaigns, query, { now: new Date(serverNow), categories, includeClosed: true });
  const price = priceLabel(query);
  const category = query.category ? categories.find((c) => c.id === query.category)?.name : null;
  const active: Array<{ label: string; href: string }> = [
    ...(price ? [{ label: price, href: catalogHref("/search", query, { priceMin: null, priceMax: null }) }] : []),
    ...query.status.map((s) => ({ label: STATUS_LABEL[s], href: catalogHref("/search", query, { status: toggleStatus(query, s) }) })),
    ...(category ? [{ label: category, href: catalogHref("/search", query, { category: null }) }] : []),
    ...(query.deliveryDays !== null ? [{ label: `Arrives within ${query.deliveryDays} days`, href: catalogHref("/search", query, { deliveryDays: null }) }] : []),
  ];
  const describe = [price ? `price ${price.toLowerCase()}` : null, ...query.status.map((s) => STATUS_LABEL[s].toLowerCase()), category].filter(Boolean).join(" and ");
  const shownQ = result.corrected ?? query.q;
  const heading = query.q ? `${result.total} result${result.total === 1 ? "" : "s"} for “${shownQ}”` : `${result.total} campaign${result.total === 1 ? "" : "s"}`;
  // The filter hiding the most - named in the "clear it to see N more" hint.
  const hint = result.hiddenBy.price > 0 && price ? { n: result.hiddenBy.price, label: price } : result.hiddenBy.status > 0 ? { n: result.hiddenBy.status, label: query.status.map((s) => STATUS_LABEL[s]).join(", ") } : null;
  const requestHref = `/requests/new${query.q ? `?product=${encodeURIComponent(query.q)}` : ""}`;
  const clearHref = catalogHref("/search", { ...query, status: [], category: null, priceMin: null, priceMax: null, deliveryDays: null });
  const panel = <FilterPanel base="/search" query={query} result={result} categories={categories} sections={["price", "status", "delivery", "category"]} showClear />;

  const cantFind = (
    <div className="flex flex-col justify-center gap-3 rounded-card border-2 border-border border-dashed p-6">
      <p className="font-bold text-body-lg text-ink">Can’t find it?</p>
      <p className="text-body text-secondary-text">Tell us the model and how many you’d take. When enough people ask for the same item, we source it.</p>
      <Link href={requestHref} className="inline-flex h-10 items-center justify-center rounded-btn bg-primary font-semibold text-body text-primary-foreground">Request a product</Link>
    </div>
  );
  const nothingElse = (
    <div className="flex flex-col items-center gap-2 rounded-card border border-border-card bg-surface p-5 text-center">
      <p className="font-bold text-body-lg text-ink">{result.total ? "Nothing else matches those filters" : "Nothing matches those filters"}</p>
      {hint ? <p className="text-body text-secondary-text">Clear “{hint.label}” to see {hint.n} more{query.q ? ` ${query.q}` : ""} campaign{hint.n === 1 ? "" : "s"}.</p> : null}
      {active.length ? <Link href={clearHref} className="mt-1 inline-flex h-11 w-full items-center justify-center rounded-btn border-2 border-ink font-semibold text-body-lg text-ink">Clear filters</Link> : null}
      <Link href={requestHref} className="mt-1 font-semibold text-accent text-body">Request this product instead<LinkArrow /></Link>
    </div>
  );

  return (
    <>
      <MobileSearchBar query={query} />
      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 lg:hidden">
        <FilterSheetButton count={active.length}>{panel}</FilterSheetButton>
        {active.map((a) => (
          <Link key={a.label} href={a.href} scroll={false} className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-background-modal px-3.5 font-semibold text-body text-ink">
            {a.label}
            <X className="size-3.5 text-muted" aria-label="remove" />
          </Link>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[250px_minmax(0,1fr)]">
        <SidebarCard>{panel}</SidebarCard>
        <section className="flex min-w-0 flex-col gap-4" aria-labelledby="search-title">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 id="search-title" className="font-bold text-body text-secondary-text lg:text-[1.6rem] lg:text-ink lg:leading-8">{heading}</h1>
              {result.corrected ? (
                <p className="mt-0.5 text-body text-secondary-text">
                  Showing results for <span className="font-semibold text-ink">{result.corrected}</span> - you searched for “{query.q}”.
                </p>
              ) : null}
              {describe ? <p className="mt-0.5 hidden text-body text-secondary-text lg:block">Filtered by {describe}</p> : null}
            </div>
            <SortSelect base="/search" query={query} options={["relevance", "closest", "closing", "price_low", "price_high"]} className="hidden lg:inline-flex" />
          </div>
          {!ok ? (
            <EmptyNote title="Search didn’t load" body="Check your connection and try again." />
          ) : (
            <CampaignResults campaigns={result.results} serverNow={serverNow} afterMobile={nothingElse} afterDesktop={cantFind} />
          )}
        </section>
      </div>
    </>
  );
}
