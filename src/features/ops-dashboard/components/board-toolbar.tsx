"use client";

import { useRouter, useSearchParams } from "next/navigation";

import { Select } from "@/components/ui";
import type { FacetCount } from "@/features/ops-campaigns/types";
import { cn } from "@/lib/cn";

const chip =
  "inline-flex h-[30px] items-center gap-1.5 rounded-input border border-border bg-surface px-2.5 font-semibold text-caption text-ink transition-colors duration-150 hover:bg-background-mobile";

/** "Category ⌄" - the shared Select in its compact filter style. */
export function CategoryFilter({ categories }: { categories: FacetCount[] }) {
  const router = useRouter();
  const params = useSearchParams();
  const value = params.get("category") ?? "";

  return (
    <Select
      variant="filter"
      aria-label="Filter by category"
      value={value}
      onChange={(event) => {
        const next = new URLSearchParams(params.toString());
        if (event.target.value) next.set("category", event.target.value);
        else next.delete("category");
        next.delete("page");
        const query = next.toString();
        router.push(query ? `/ops?${query}` : "/ops", { scroll: false });
      }}
      className={cn("h-[30px] px-2.5 font-semibold text-caption lg:h-[30px]", value && "border-accent/40 text-accent")}
    >
      <option value="">All categories</option>
      {categories.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name} ({c.count})
        </option>
      ))}
    </Select>
  );
}

/**
 * Server-side CSV (GET platform/export/campaigns/) - every page for the
 * current tab and category, logged like the other exports. A plain link: the
 * BFF route attaches the staff token and streams the file back.
 */
export function ExportCsvButton({ href }: { href: string }) {
  return (
    <a href={href} download className={chip}>
      Export CSV
    </a>
  );
}
