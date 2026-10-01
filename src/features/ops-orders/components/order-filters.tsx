"use client";

import { Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { FilterSelect, type FilterSelectOption } from "@/components/ui";
import { useOpsFiltersStore } from "@/stores";

export const DATE_WINDOWS: FilterSelectOption[] = [
  { value: "7d", label: "Last 7d" },
  { value: "30d", label: "Last 30d" },
  { value: "90d", label: "Last 90d" },
  { value: "all", label: "All time" },
];

/** Ghana's sixteen regions - matched against the order's delivery region. */
const REGIONS = [
  "Ahafo",
  "Ashanti",
  "Bono",
  "Bono East",
  "Central",
  "Eastern",
  "Greater Accra",
  "North East",
  "Northern",
  "Oti",
  "Savannah",
  "Upper East",
  "Upper West",
  "Volta",
  "Western",
  "Western North",
];

/**
 * Search + Campaign / Date / Region filters for Master orders. The URL is the
 * source of truth (shareable, back-button safe); the store remembers the last
 * applied query so returning from an order keeps the view.
 */
export function OrderFilters({
  campaigns,
  basePath = "/ops/orders",
}: {
  campaigns: FilterSelectOption[];
  basePath?: string;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [term, setTerm] = useState(params.get("search") ?? "");
  const remember = useOpsFiltersStore((s) => s.remember);

  useEffect(() => {
    remember("orders", params.toString());
  }, [params, remember]);

  useEffect(() => {
    setTerm(params.get("search") ?? "");
  }, [params]);

  const setParam = useCallback(
    (updates: Record<string, string | null>) => {
      const next = new URLSearchParams(params.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === "") next.delete(key);
        else next.set(key, value);
      }
      next.delete("page");
      const q = next.toString();
      router.push(q ? `${basePath}?${q}` : basePath);
    },
    [basePath, params, router],
  );

  return (
    <div className="flex flex-wrap items-center gap-2">
      <form
        role="search"
        className="w-full sm:w-60"
        onSubmit={(event) => {
          event.preventDefault();
          setParam({ search: term.trim() || null });
        }}
      >
        <label className="flex h-input-mobile items-center gap-2 rounded-input-sm border border-border bg-surface px-3 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15 lg:h-input-desktop">
          <Search className="size-3.5 shrink-0 text-muted" aria-hidden />
          <input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            onBlur={() => {
              if ((params.get("search") ?? "") !== term.trim()) setParam({ search: term.trim() || null });
            }}
            placeholder="Order ID, customer, phone"
            aria-label="Search orders by order ID, customer or phone"
            className="min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-muted"
          />
        </label>
      </form>
      <FilterSelect
        label="Campaign"
        value={params.get("campaign") ?? ""}
        options={[{ value: "", label: "All" }, ...campaigns]}
        onChange={(e) => setParam({ campaign: e.target.value || null })}
      />
      <FilterSelect
        label="Date"
        value={params.get("date") ?? "30d"}
        options={DATE_WINDOWS}
        onChange={(e) => setParam({ date: e.target.value === "30d" ? null : e.target.value })}
      />
      <FilterSelect
        label="Region"
        value={params.get("region") ?? ""}
        options={[{ value: "", label: "All" }, ...REGIONS.map((r) => ({ value: r, label: r }))]}
        onChange={(e) => setParam({ region: e.target.value || null })}
      />
    </div>
  );
}
