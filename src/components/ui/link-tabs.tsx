import Link from "next/link";

import { cn } from "@/lib/cn";

export interface LinkTab {
  value: string;
  label: string;
  count?: number | null;
  /** `bad` renders the inactive tab red - money owed, failures. */
  tone?: "bad";
}

const n = new Intl.NumberFormat("en-GH");

/**
 * URL-driven tab strip: "Queued 9 · Processing 6 · Completed 48 · Failed 2".
 * Server-safe (plain links); scrolls sideways on a phone.
 */
export function LinkTabs({
  tabs,
  active,
  hrefFor,
  label,
  className,
}: {
  tabs: LinkTab[];
  active: string;
  hrefFor: (value: string) => string;
  label: string;
  className?: string;
}) {
  return (
    <nav aria-label={label} className={cn("hide-scrollbar flex gap-5 overflow-x-auto overflow-y-hidden border-border-hairline border-b", className)}>
      {tabs.map((tab) => {
        const isActive = tab.value === active;
        return (
          <Link
            key={tab.value}
            href={hrefFor(tab.value)}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "-mb-px whitespace-nowrap border-b-2 py-2.5 text-body-lg transition-colors",
              isActive
                ? "border-ink font-bold text-ink"
                : cn("border-transparent font-medium hover:text-ink", tab.tone === "bad" ? "text-danger" : "text-muted"),
            )}
          >
            {tab.label}
            {typeof tab.count === "number" ? <span className="ml-1.5 tabular-nums">{n.format(tab.count)}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
