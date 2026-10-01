import { ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "@/lib/cn";

/**
 * Prev/next pager for the API's page-number lists. Presentational - the caller
 * owns the page state (via nuqs on list screens) and passes handlers.
 */
export function Pagination({
  page,
  totalPages,
  onPrev,
  onNext,
  className,
}: {
  page: number;
  totalPages: number;
  onPrev: () => void;
  onNext: () => void;
  className?: string;
}) {
  const btn =
    "grid size-9 place-items-center rounded-btn-desktop border border-border bg-surface text-ink disabled:opacity-40 hover:enabled:bg-background-modal";
  return (
    <div className={cn("flex items-center justify-between gap-3", className)}>
      <button type="button" onClick={onPrev} disabled={page <= 1} className={btn} aria-label="Previous page">
        <ChevronLeft className="size-4" />
      </button>
      <span className="text-caption text-secondary-text tabular-nums">
        Page {page} of {Math.max(1, totalPages)}
      </span>
      <button
        type="button"
        onClick={onNext}
        disabled={page >= totalPages}
        className={btn}
        aria-label="Next page"
      >
        <ChevronRight className="size-4" />
      </button>
    </div>
  );
}
