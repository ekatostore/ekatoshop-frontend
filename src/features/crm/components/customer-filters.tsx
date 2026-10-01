"use client";

import { Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";

import { Select } from "@/components/ui";

export function CustomerFilters() {
  const router = useRouter();
  const params = useSearchParams();
  const [term, setTerm] = useState(params.get("search") ?? "");

  const setParam = useCallback(
    (updates: Record<string, string | null>) => {
      const next = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(updates)) {
        if (!v) next.delete(k);
        else next.set(k, v);
      }
      if (!("page" in updates)) next.delete("page");
      const q = next.toString();
      router.push(q ? `/ops/customers?${q}` : "/ops/customers");
    },
    [params, router],
  );

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <form className="flex-1" onSubmit={(e) => { e.preventDefault(); setParam({ search: term.trim() || null }); }}>
        <div className="flex h-input-mobile items-center gap-2 rounded-input-sm border border-border bg-surface px-3 focus-within:border-accent lg:h-input-desktop">
          <Search className="size-4 text-muted" />
          <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search name, phone or email" aria-label="Search customers" className="min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-muted" />
        </div>
      </form>
      <div className="w-full sm:w-44">
        <Select value={params.get("is_suspended") ?? ""} onChange={(e) => setParam({ is_suspended: e.target.value || null })} aria-label="Status">
          <option value="">All customers</option>
          <option value="false">Active</option>
          <option value="true">Suspended</option>
        </Select>
      </div>
    </div>
  );
}
