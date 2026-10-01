"use client";

import { Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { FilterSelect } from "@/components/ui";
import { cn } from "@/lib/cn";

import { TOPIC_LABEL } from "../inbox";

/** Search + filters. Everything lives in the URL, so a filtered inbox can be bookmarked or shared. */
export function InboxToolbar({ showMine }: { showMine: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("search") ?? "");
  const first = useRef(true);

  const update = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    p.delete("page");
    router.replace(`${pathname}${p.size ? `?${p.toString()}` : ""}`, { scroll: false });
  };

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = window.setTimeout(() => update({ search: q.trim() || null }), 300);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- debounce on the text only
  }, [q]);

  const toggle = (key: string, label: string) => {
    const on = params.get(key) === "1";
    return (
      <button
        key={key}
        type="button"
        aria-pressed={on}
        onClick={() => update({ [key]: on ? null : "1" })}
        className={cn("h-input-mobile shrink-0 rounded-input-sm border px-3 font-medium text-body transition-colors lg:h-input-desktop", on ? "border-accent bg-accent/5 text-accent" : "border-border bg-surface text-secondary-text hover:text-ink")}
      >
        {label}
      </button>
    );
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex h-input-mobile min-w-[14rem] flex-1 items-center gap-2 rounded-input-sm border border-border bg-surface px-3 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15 lg:h-input-desktop lg:max-w-sm">
        <Search className="size-4 shrink-0 text-muted" aria-hidden />
        <span className="sr-only">Search conversations</span>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Customer, phone or order code" className="min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-muted" />
        {q ? (
          <button type="button" aria-label="Clear search" onClick={() => setQ("")} className="text-muted hover:text-ink">
            <X className="size-4" aria-hidden />
          </button>
        ) : null}
      </label>
      <FilterSelect label="Topic" value={params.get("topic") ?? ""} onChange={(e) => update({ topic: e.target.value || null })} options={[{ value: "", label: "Any" }, ...Object.entries(TOPIC_LABEL).map(([value, label]) => ({ value, label }))]} />
      {toggle("unread", "Unread")}
      {toggle("refund", "Has refund")}
      {showMine ? toggle("mine", "Mine") : null}
    </div>
  );
}
