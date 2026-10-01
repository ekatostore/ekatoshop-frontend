import type { Metadata } from "next";
import Link from "next/link";

import { applyCatalog, catalogHref, categoryFamily, parseCatalogQuery, STATUS_LABEL, toggleStatus } from "@/features/shop/catalog";
import { SortSelect } from "@/features/shop/components/catalog-controls";
import { CampaignResults } from "@/features/shop/components/campaign-ui";
import { EmptyNote } from "@/features/shop/components/empty-note";
import { MobileBar } from "@/features/shop/components/mobile-bar";
import { fetchCatalog, fetchCategoryList } from "@/features/shop/server";
import type { ShopCategory } from "@/features/shop/types";
import { cn } from "@/lib/cn";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = pageMetadata({
  title: "Shop group buys by category",
  description:
    "Browse group buys by category: phones, laptops, appliances and more, imported to Ghana at bulk prices with duty included.",
  path: "/browse",
});

/** Category browse (designs: category browse desktop + mobile). `?category=` includes subcategories. */
export default async function BrowsePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const serverNow = new Date().toISOString();
  const [{ campaigns, ok }, categories] = await Promise.all([fetchCatalog(), fetchCategoryList()]);
  const query = parseCatalogQuery(sp);
  const result = applyCatalog(campaigns, query, { now: new Date(serverNow), categories });

  const byId = new Map(categories.map((c) => [c.id, c]));
  const selected = query.category ? byId.get(query.category) ?? null : null;
  const topOf = (c: ShopCategory | null): ShopCategory | null => {
    let cur = c;
    while (cur?.parent && byId.get(cur.parent)) cur = byId.get(cur.parent) ?? null;
    return cur;
  };
  const top = topOf(selected);
  // Counts ignore the category filter itself (facet rule), summed over each family.
  const count = (id: string) => [...categoryFamily(categories, id)].reduce((n, cid) => n + (result.facets.categories[cid] ?? 0), 0);
  const topLevel = categories.filter((c) => !c.parent).sort((a, b) => a.sort_order - b.sort_order);
  const children = (id: string) => categories.filter((c) => c.parent === id).sort((a, b) => a.sort_order - b.sort_order);
  const allCount = Object.values(result.facets.categories).reduce((n, k) => n + k, 0);
  const title = selected?.name ?? "All categories";
  const href = (patch: Parameters<typeof catalogHref>[2]) => catalogHref("/browse", query, patch);

  return (
    <>
      <MobileBar title={title} backHref={selected ? (selected.parent ? href({ category: selected.parent }) : "/browse") : "/"} />

      {/* Phone: sibling / child chips */}
      <div className="-mx-4 mb-2 flex gap-2 overflow-x-auto px-4 pb-1 lg:hidden">
        {(top ? [{ id: top.id, name: "All" }, ...children(top.id)] : [{ id: "", name: "All" }, ...topLevel]).map((c) => {
          const on = c.id ? query.category === c.id : !query.category;
          return (
            <Link key={c.id || "all"} href={href({ category: c.id || null })} scroll={false} className={cn("inline-flex h-9 shrink-0 items-center rounded-full px-3.5 font-semibold text-body transition-colors", on ? "bg-primary text-primary-foreground" : "bg-background-modal text-ink")}>
              {c.name} <span className={cn("ml-1", on ? "text-primary-foreground/70" : "text-muted")}>{c.id ? count(c.id) : allCount}</span>
            </Link>
          );
        })}
      </div>

      <p className="mb-4 hidden text-caption text-secondary-text lg:block">
        <Link href="/browse" className="hover:text-ink">Categories</Link>
        {top && top !== selected ? <> / <Link href={href({ category: top.id })} className="hover:text-ink">{top.name}</Link></> : null}
        {selected ? <> / <span className="text-ink">{selected.name}</span></> : null}
      </p>

      <div className="grid gap-6 lg:grid-cols-[230px_minmax(0,1fr)]">
        <aside className="hidden h-fit rounded-card border border-border-card bg-surface p-5 lg:block">
          <p className="mb-2 font-mono font-semibold text-caption text-muted uppercase tracking-[0.08em]">Categories</p>
          <ul className="flex flex-col">
            {topLevel.map((c) => {
              const on = top?.id === c.id;
              return (
                <li key={c.id}>
                  <Link href={href({ category: c.id })} scroll={false} className={cn("block py-1 text-body hover:text-ink", on && query.category === c.id ? "font-bold text-ink" : on ? "font-semibold text-ink" : "text-secondary-text")}>
                    {c.name} <span className="text-muted">{count(c.id)}</span>
                  </Link>
                  {on
                    ? children(c.id).map((k) => (
                        <Link key={k.id} href={href({ category: k.id })} scroll={false} className={cn("block py-1 pl-3 text-body hover:text-ink", query.category === k.id ? "font-semibold text-ink" : "text-secondary-text")}>
                          ↳ {k.name} <span className="text-muted">{count(k.id)}</span>
                        </Link>
                      ))
                    : null}
                </li>
              );
            })}
          </ul>
          <div className="my-4 h-px bg-border-hairline" />
          <p className="mb-1.5 font-semibold text-body text-ink">Status</p>
          {(["near_moq", "closing_24h", "target_met"] as const).map((s) => {
            const on = query.status.includes(s);
            return (
              <Link key={s} href={href({ status: toggleStatus(query, s) })} scroll={false} className={cn("flex items-center gap-2 py-1 text-body", on ? "font-semibold text-ink" : "text-secondary-text")}>
                <span aria-hidden className={cn("inline-block size-3 rounded-[2px] border", on ? "border-ink bg-ink" : "border-muted")} />
                {STATUS_LABEL[s]}
                {on ? <span className="sr-only">(selected)</span> : null}
              </Link>
            );
          })}
        </aside>

        <section className="flex min-w-0 flex-col gap-4" aria-labelledby="browse-title">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h1 id="browse-title" className="hidden font-bold text-display-lg lg:text-[1.6rem] text-ink leading-8 lg:block">{title}</h1>
              <p className="text-body text-secondary-text">
                {result.total} live campaign{result.total === 1 ? "" : "s"}
                <span className="hidden lg:inline"> · duty and clearing already in the price</span>
              </p>
              {selected?.slug ? (
                <Link href={`/categories/${selected.slug}`} className="text-body font-semibold text-accent hover:underline">
                  About {selected.name} group buys
                </Link>
              ) : null}
            </div>
            <SortSelect base="/browse" query={query} options={["closest", "closing", "new", "price_low", "price_high"]} compact className="lg:hidden" />
            <SortSelect base="/browse" query={query} options={["closest", "closing", "new", "price_low", "price_high"]} className="hidden lg:inline-flex" />
          </div>
          {!ok ? (
            <EmptyNote title="Campaigns didn’t load" body="Check your connection and try again." />
          ) : result.total === 0 ? (
            <EmptyNote title="No live campaigns here yet" body="Ask for what you want and we’ll look for a supplier." action={{ href: "/requests/new", label: "Request a product" }} />
          ) : (
            <CampaignResults campaigns={result.results} serverNow={serverNow} />
          )}
        </section>
      </div>
    </>
  );
}
