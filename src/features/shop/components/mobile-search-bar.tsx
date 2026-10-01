"use client";

import { ArrowLeft, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { catalogHref, type CatalogQuery } from "../catalog";

/** Phone search screen header: back · input · clear. Keeps active filters when the term changes. */
export function MobileSearchBar({ query }: { query: CatalogQuery }) {
  const router = useRouter();
  const [q, setQ] = useState(query.q);
  return (
    <div className="sticky top-0 z-30 -mx-4 -mt-5 mb-3 border-border-hairline border-b bg-surface/95 px-2 pt-safe pb-2.5 backdrop-blur lg:hidden">
      <form
        role="search"
        className="flex items-center gap-1 pt-2"
        onSubmit={(e) => {
          e.preventDefault();
          router.push(catalogHref("/search", query, { q: q.trim(), sort: "relevance" }));
        }}
      >
        <Link href="/" aria-label="Back" className="grid size-10 shrink-0 place-items-center rounded-btn text-ink">
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
        <label className="flex h-11 min-w-0 flex-1 items-center rounded-btn border-2 border-accent bg-surface px-3">
          <span className="sr-only">Search campaigns</span>
          <input type="search" enterKeyHint="search" autoFocus={!query.q} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search laptops, appliances…" className="min-w-0 flex-1 bg-transparent text-input-mobile text-ink outline-none placeholder:text-muted" />
          {q ? (
            <button type="button" aria-label="Clear search" onClick={() => setQ("")} className="grid size-7 place-items-center text-muted">
              <X className="size-4" aria-hidden />
            </button>
          ) : null}
        </label>
      </form>
    </div>
  );
}
