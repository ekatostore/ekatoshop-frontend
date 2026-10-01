import { ArrowRight, ArrowLeft } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/cn";

/** Page numbers around the current one, e.g. [1, 2, 3, 4, 5] or [4, 5, 6, 7, 8]. */
function windowOf(page: number, total: number, width = 5): number[] {
  const half = Math.floor(width / 2);
  let start = Math.max(1, page - half);
  const end = Math.min(total, start + width - 1);
  start = Math.max(1, end - width + 1);
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
}

/**
 * Numbered pager for console tables - "1 2 3 4 5 →". Server-safe: plain
 * links built by the caller's `hrefFor`, so the page lives in the URL.
 */
export function PageLinks({
  page,
  totalPages,
  hrefFor,
  className,
}: {
  page: number;
  totalPages: number;
  hrefFor: (page: number) => string;
  className?: string;
}) {
  if (totalPages <= 1) return null;
  const link = "grid min-w-6 place-items-center rounded-input-sm px-1 py-0.5 font-mono text-body-sm";
  return (
    <nav aria-label="Pagination" className={cn("flex items-center gap-1", className)}>
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} aria-label="Previous page" className={cn(link, "text-accent hover:bg-background-modal")}>
          <ArrowLeft className="size-3.5" />
        </Link>
      ) : null}
      {windowOf(page, totalPages).map((n) =>
        n === page ? (
          <span key={n} aria-current="page" className={cn(link, "font-semibold text-ink")}>
            {n}
          </span>
        ) : (
          <Link key={n} href={hrefFor(n)} className={cn(link, "text-accent hover:bg-background-modal")}>
            {n}
          </Link>
        ),
      )}
      {page < totalPages ? (
        <Link href={hrefFor(page + 1)} aria-label="Next page" className={cn(link, "text-accent hover:bg-background-modal")}>
          <ArrowRight className="size-3.5" />
        </Link>
      ) : null}
    </nav>
  );
}
