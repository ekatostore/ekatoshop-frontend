import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

import { catalogHref, DELIVERY_OPTIONS, STATUS_LABEL, toggleStatus, type CatalogQuery, type CatalogResult, type StatusGroup } from "../catalog";
import type { ShopCategory } from "../types";
import { PriceRange } from "./catalog-controls";

/**
 * The filter panel (desktop sidebar; the same panel sits in a sheet on
 * phones). Status and category are plain links, so filtering works before
 * scripts load; only the price slider needs JavaScript.
 */

function Box({ on }: { on: boolean }) {
  return <span aria-hidden className={cn("inline-block size-3 shrink-0 rounded-[2px] border", on ? "border-ink bg-ink" : "border-muted bg-surface")} />;
}

function Heading({ children }: { children: string }) {
  return <p className="mb-1.5 font-semibold text-body text-ink">{children}</p>;
}

function Option({ href, on, label, count }: { href: string; on: boolean; label: string; count?: number }) {
  return (
    <Link href={href} scroll={false} className={cn("flex items-center gap-2 rounded-input-sm py-1 text-body transition-colors hover:text-ink", on ? "font-semibold text-ink" : "text-secondary-text")}>
      <Box on={on} />
      <span className="truncate">
        {label}
        {count !== undefined ? <span className="text-muted"> ({count})</span> : null}
      </span>
      {on ? <span className="sr-only">(selected)</span> : null}
    </Link>
  );
}

export function FilterPanel({
  base,
  query,
  result,
  categories,
  sections = ["status", "category", "price"],
  statuses = ["near_moq", "closing_24h", "target_met", "just_launched"],
  showClear = false,
}: {
  base: string;
  query: CatalogQuery;
  result: CatalogResult;
  categories: ShopCategory[];
  sections?: Array<"status" | "category" | "price" | "delivery">;
  statuses?: StatusGroup[];
  showClear?: boolean;
}) {
  const topLevel = categories.filter((c) => !c.parent);
  const anyActive = query.status.length > 0 || query.category || query.priceMin !== null || query.priceMax !== null || query.deliveryDays !== null;
  // "Just launched" needs published_at from the backend (gap S7) - hide it until any campaign has one.
  const visibleStatuses = statuses.filter((s) => s !== "just_launched" || result.facets.status.just_launched > 0);
  const price = result.facets.price;

  const blocks = {
    status: (
      <div key="status">
        <Heading>{base === "/search" ? "Campaign status" : "Status"}</Heading>
        {visibleStatuses.map((s) => (
          <Option key={s} href={catalogHref(base, query, { status: toggleStatus(query, s) })} on={query.status.includes(s)} label={STATUS_LABEL[s]} count={result.facets.status[s]} />
        ))}
      </div>
    ),
    category: topLevel.length ? (
      <div key="category">
        <Heading>Category</Heading>
        {topLevel.map((c) => (
          <Option key={c.id} href={catalogHref(base, query, { category: query.category === c.id ? null : c.id })} on={query.category === c.id} label={c.name} />
        ))}
      </div>
    ) : null,
    delivery: Object.keys(result.facets.delivery).length ? (
      <div key="delivery">
        <Heading>Delivery window</Heading>
        {DELIVERY_OPTIONS.map((d) => (
          <Option key={d} href={catalogHref(base, query, { deliveryDays: query.deliveryDays === d ? null : d })} on={query.deliveryDays === d} label={`Within ${d} days`} count={result.facets.delivery[d]} />
        ))}
      </div>
    ) : null,
    price: price && price.max > price.min ? (
      <div key="price">
        <Heading>Price (GHS)</Heading>
        <PriceRange key={`${query.priceMin}-${query.priceMax}`} base={base} query={query} floor={price.min} ceil={price.max} />
      </div>
    ) : null,
  };

  return (
    <nav aria-label="Filters" className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <p className="font-mono font-semibold text-caption text-muted uppercase tracking-[0.08em]">Filters</p>
        {showClear && anyActive ? (
          <Link href={catalogHref(base, { ...query, status: [], category: null, priceMin: null, priceMax: null, deliveryDays: null })} scroll={false} className="font-semibold text-accent text-caption hover:underline">
            Clear all
          </Link>
        ) : null}
      </div>
      {sections.map((s) => blocks[s])}
    </nav>
  );
}

/** Sidebar card wrapper (desktop). */
export function SidebarCard({ children, className }: { children: ReactNode; className?: string }) {
  return <aside className={cn("hidden h-fit rounded-card border border-border-card bg-surface p-5 lg:block", className)}>{children}</aside>;
}
