import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { applyCatalog, parseCatalogQuery } from "@/features/shop/catalog";
import { categoryIndexable, categoryJsonLd, categorySeoDescription, categorySeoTitle } from "@/features/shop/category-seo";
import { CampaignResults } from "@/features/shop/components/campaign-ui";
import { EmptyNote } from "@/features/shop/components/empty-note";
import { MobileBar } from "@/features/shop/components/mobile-bar";
import { fetchCatalog, fetchCategoryList, fetchCategoryPage } from "@/features/shop/server";
import { jsonLd, NOINDEX, pageMetadata } from "@/lib/seo";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const c = await fetchCategoryPage((await params).slug);
  if (!c) return { title: "Category", robots: NOINDEX };
  return {
    ...pageMetadata({
      title: categorySeoTitle(c),
      description: categorySeoDescription(c),
      path: `/categories/${c.slug}`,
      images: c.image_url ? [c.image_url] : undefined,
    }),
    ...(categoryIndexable(c) ? {} : { robots: NOINDEX }),
  };
}

/**
 * /categories/<slug> - a category's own page: "<Category> in Ghana", its intro,
 * its subcategories and every open group buy in it (subcategories included).
 * Crawlable and linkable, unlike /browse?category=<id>, which is the filter UI.
 */
export default async function CategoryPage({ params }: Params) {
  const { slug } = await params;
  const c = await fetchCategoryPage(slug);
  if (!c) notFound();

  const serverNow = new Date().toISOString();
  const [{ campaigns, ok }, listed] = await Promise.all([fetchCatalog(), fetchCategoryList()]);
  // The shop list only has categories with live campaigns; add this family so the filter is complete.
  const family = [
    { id: c.id, parent: c.parent?.id ?? null },
    ...c.children.map((ch) => ({ id: ch.id, parent: c.id })),
  ];
  const categories = [...listed.filter((x) => !family.some((f) => f.id === x.id)), ...family];
  const result = applyCatalog(campaigns, parseCatalogQuery({ category: c.id }), { now: new Date(serverNow), categories });
  const lower = c.name.toLowerCase();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd(categoryJsonLd(c, result.results.map((x) => ({ id: x.id, name: x.product_title || x.title }))))}
      />
      <MobileBar title={c.name} backHref={c.parent ? `/categories/${c.parent.slug}` : "/browse"} />

      <div className="flex flex-col gap-5">
        <nav aria-label="Breadcrumb" className="hidden text-body text-secondary-text lg:block">
          <Link href="/" className="hover:text-ink">Home</Link>
          {" / "}
          <Link href="/browse" className="hover:text-ink">Categories</Link>
          {c.parent ? (
            <>
              {" / "}
              <Link href={`/categories/${c.parent.slug}`} className="hover:text-ink">{c.parent.name}</Link>
            </>
          ) : null}
          {" / "}
          <span aria-current="page" className="text-ink">{c.name}</span>
        </nav>

        <header className="flex flex-col gap-2">
          <h1 className="font-bold text-display-lg text-ink leading-8 lg:text-[1.6rem]">{c.name} in Ghana</h1>
          <p className="max-w-[68ch] text-pretty text-body-lg text-secondary-text">
            {c.description ||
              `Group buys for ${lower} at import prices. Your money is held until the group fills, duty is already in the price, and you’re refunded automatically if it doesn’t fill.`}
          </p>
          <p className="text-body text-muted">
            {result.total} open group buy{result.total === 1 ? "" : "s"}
            <span className="hidden lg:inline"> · duty and clearing already in the price</span>
          </p>
        </header>

        {c.children.length > 0 ? (
          <nav aria-label={`${c.name} subcategories`} className="flex flex-wrap gap-2">
            {c.children.map((ch) => (
              <Link
                key={ch.id}
                href={`/categories/${ch.slug}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 font-semibold text-body text-ink hover:bg-background-modal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {ch.name}
                <span className="font-mono text-caption text-muted">{ch.campaign_count}</span>
              </Link>
            ))}
          </nav>
        ) : null}

        {!ok ? (
          <EmptyNote title="Group buys didn’t load" body="Check your connection and try again." />
        ) : result.total === 0 ? (
          <EmptyNote
            title={`No ${lower} group buys are open right now`}
            body="New group buys open every week. Ask for what you want and we’ll look for a supplier."
            action={{ href: "/requests/new", label: "Request a product" }}
          />
        ) : (
          <CampaignResults campaigns={result.results} serverNow={serverNow} />
        )}

        <p className="text-body text-secondary-text">
          Looking for something else? <Link href="/live" className="font-semibold text-accent hover:underline">See all live group buys</Link>
        </p>
      </div>
    </>
  );
}
