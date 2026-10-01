"use client";

import { Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";

import { Select } from "@/components/ui";

import { CAMPAIGN_STATUS_FILTERS } from "../format";
import type { CampaignFacets } from "../types";

function useSetParam() {
  const router = useRouter();
  const params = useSearchParams();
  return useCallback(
    (updates: Record<string, string | null>) => {
      const next = new URLSearchParams(params.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (!value) next.delete(key);
        else next.set(key, value);
      }
      if (!("page" in updates)) next.delete("page");
      const query = next.toString();
      router.push(query ? `/ops/campaigns?${query}` : "/ops/campaigns");
    },
    [params, router],
  );
}

/** Search + status/category/supplier facets. Category & supplier options come
 *  from the backend facet counts, so each shows how many campaigns match. */
export function CampaignFilters({ facets }: { facets: CampaignFacets }) {
  const params = useSearchParams();
  const setParam = useSetParam();
  const [term, setTerm] = useState(params.get("search") ?? "");
  const status = params.get("status") ?? "";
  const category = params.get("category") ?? "";
  const supplier = params.get("supplier") ?? "";

  return (
    <div className="flex flex-col gap-3">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setParam({ search: term.trim() || null });
        }}
      >
        <div className="flex h-input-mobile items-center gap-2 rounded-input-sm border border-border bg-surface px-3 focus-within:border-accent lg:h-input-desktop">
          <Search className="size-4 text-muted" />
          <input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Search title, code, product or SKU"
            aria-label="Search campaigns"
            className="min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-muted"
          />
        </div>
      </form>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Select
          value={status}
          onChange={(e) => setParam({ status: e.target.value || null })}
          aria-label="Status"
        >
          {CAMPAIGN_STATUS_FILTERS.map((o) => {
            const count = o.value ? facets.status?.[o.value] : undefined;
            return (
              <option className="" key={o.value} value={o.value}>
                {o.label}
                {typeof count === "number" ? ` (${count})` : ""}
              </option>
            );
          })}
        </Select>
        <Select
          value={category}
          onChange={(e) => setParam({ category: e.target.value || null })}
          aria-label="Category"
        >
          <option value="">All categories</option>
          {facets.category.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.count})
            </option>
          ))}
        </Select>
        <Select
          value={supplier}
          onChange={(e) => setParam({ supplier: e.target.value || null })}
          aria-label="Supplier"
        >
          <option value="">All suppliers</option>
          {facets.supplier.map((sp) => (
            <option key={sp.id} value={sp.id}>
              {sp.name} ({sp.count})
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
}
