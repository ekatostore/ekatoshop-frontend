"use client";

import { SlidersHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

import { Select } from "@/components/ui";
import { cn } from "@/lib/cn";

import { catalogHref, SORT_LABEL, type CatalogQuery, type SortKey } from "../catalog";
import { Sheet } from "./sheet";

/** "Sort: Closest to MOQ ⌄" - the shared Select; `compact` shows just the value. */
export function SortSelect({ base, query, options, className, compact = false }: { base: string; query: CatalogQuery; options: SortKey[]; className?: string; compact?: boolean }) {
  const router = useRouter();
  return (
    <Select
      variant="filter"
      aria-label="Sort by"
      filterLabel={compact ? undefined : "Sort"}
      bare={compact}
      value={query.sort}
      onChange={(e) => router.push(catalogHref(base, query, { sort: e.target.value as SortKey }), { scroll: false })}
      wrapperClassName={className}
      className={cn(
        "font-semibold",
        compact ? "h-auto border-0 bg-transparent px-0 hover:bg-transparent lg:h-auto" : "h-10 rounded-btn border-border-card lg:h-10",
      )}
    >
      {options.map((o) => (
        <option key={o} value={o}>
          {SORT_LABEL[o]}
        </option>
      ))}
    </Select>
  );
}

/** Two-thumb price range. Commits to the URL when a thumb is released. */
export function PriceRange({ base, query, floor, ceil }: { base: string; query: CatalogQuery; floor: number; ceil: number }) {
  const router = useRouter();
  const step = ceil - floor > 2000 ? 50 : 10;
  const lo0 = Math.floor(floor / step) * step;
  const hi0 = Math.ceil(ceil / step) * step;
  const [lo, setLo] = useState(query.priceMin ?? lo0);
  const [hi, setHi] = useState(query.priceMax ?? hi0);
  const commit = (nextLo: number, nextHi: number) =>
    router.push(catalogHref(base, query, { priceMin: nextLo <= lo0 ? null : nextLo, priceMax: nextHi >= hi0 ? null : nextHi }), { scroll: false });
  const span = Math.max(1, hi0 - lo0);
  const thumb =
    "pointer-events-none absolute inset-0 h-full w-full appearance-none bg-transparent [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-surface [&::-webkit-slider-thumb]:bg-accent [&::-webkit-slider-thumb]:shadow [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-surface [&::-moz-range-thumb]:bg-accent";
  return (
    <div className="flex flex-col gap-2">
      <div className="relative h-4">
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-border" />
        <div className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-accent" style={{ left: `${((lo - lo0) / span) * 100}%`, right: `${100 - ((hi - lo0) / span) * 100}%` }} />
        <input type="range" aria-label="Minimum price" min={lo0} max={hi0} step={step} value={lo} onChange={(e) => setLo(Math.min(Number(e.target.value), hi - step))} onPointerUp={() => commit(lo, hi)} onKeyUp={() => commit(lo, hi)} className={thumb} />
        <input type="range" aria-label="Maximum price" min={lo0} max={hi0} step={step} value={hi} onChange={(e) => setHi(Math.max(Number(e.target.value), lo + step))} onPointerUp={() => commit(lo, hi)} onKeyUp={() => commit(lo, hi)} className={thumb} />
      </div>
      <div className="flex justify-between font-mono text-caption text-secondary-text tabular-nums">
        <span>{lo.toLocaleString("en-GH")}</span>
        <span>{hi.toLocaleString("en-GH")}</span>
      </div>
    </div>
  );
}

/** Phones: "Filters 2" chip that opens the full filter panel in a sheet. */
export function FilterSheetButton({ count, children }: { count: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={cn("inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 font-semibold text-body", count ? "bg-primary text-primary-foreground" : "bg-background-modal text-ink")}>
        <SlidersHorizontal className="size-3.5" aria-hidden />
        Filters{count ? ` ${count}` : ""}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Filters">
        <div className="pb-6" onClickCapture={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}>
          {children}
        </div>
      </Sheet>
    </>
  );
}
