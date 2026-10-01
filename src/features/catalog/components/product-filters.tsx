"use client";

import { Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { FilterSelect } from "@/components/ui";

/** "SKU or name…" · Category: All · Supplier: All - all in the URL. */
export function ProductFilters({
  categories,
  suppliers,
}: {
  categories: { value: string; label: string }[];
  suppliers: { value: string; label: string }[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");

  const push = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    next.delete("page");
    router.push(`${pathname}?${next.toString()}`);
  };

  useEffect(() => {
    const current = params.get("q") ?? "";
    if (q === current) return;
    const id = setTimeout(() => push({ q: q.trim() }), 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      <label className="flex h-input-mobile items-center gap-2 rounded-input-sm border border-border bg-surface px-3 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15 sm:w-64 lg:h-input-desktop">
        <Search className="size-4 text-muted" aria-hidden />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="SKU or name…"
          aria-label="Search products by SKU or name"
          className="min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-muted"
        />
      </label>
      <div className="flex gap-2">
        <FilterSelect
          label="Category"
          value={params.get("category") ?? ""}
          options={[{ value: "", label: "All" }, ...categories]}
          onChange={(e) => push({ category: e.target.value })}
        />
        <FilterSelect
          label="Supplier"
          value={params.get("supplier") ?? ""}
          options={[{ value: "", label: "All" }, ...suppliers]}
          onChange={(e) => push({ supplier: e.target.value })}
        />
      </div>
    </div>
  );
}
