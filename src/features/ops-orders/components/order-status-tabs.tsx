import Link from "next/link";

import { cn } from "@/lib/cn";

import type { OperationsSummary, OrderStatus } from "../types";

export type OrderTab = "all" | OrderStatus | "refunds";

const TABS: { value: OrderTab; label: string }[] = [
  { value: "all", label: "All" },
  { value: "awaiting_moq", label: "Awaiting MOQ" },
  { value: "ordered", label: "Ordered" },
  { value: "in_transit", label: "In transit" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
  { value: "refunds", label: "Refunds" },
];

const count = new Intl.NumberFormat("en-GH");

/**
 * Status tabs for Master orders: "All 1,284 · Awaiting MOQ 412 · … · Refunds 20".
 * Counts come from platform/analytics/operations (not the current filter);
 * Refunds is red because every one of them is money owed back.
 */
export function OrderStatusTabs({
  active,
  summary,
  hrefFor,
}: {
  active: OrderTab;
  summary: OperationsSummary | null;
  hrefFor: (tab: OrderTab) => string;
}) {
  const by = summary?.orders_by_status ?? {};
  const total = summary ? Object.values(by).reduce<number>((n, v) => n + (v ?? 0), 0) : null;
  const countFor = (tab: OrderTab): number | null => {
    if (!summary) return null;
    if (tab === "all") return total;
    if (tab === "refunds") return summary.open_refunds;
    return by[tab] ?? 0;
  };

  return (
    <nav aria-label="Order status" className="flex gap-5 overflow-x-auto px-5 hide-scrollbar">
      {TABS.map((tab) => {
        const isActive = tab.value === active;
        const n = countFor(tab.value);
        return (
          <Link
            key={tab.value}
            href={hrefFor(tab.value)}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "-mb-px whitespace-nowrap border-b-2 py-3 text-body-lg transition-colors",
              isActive
                ? "border-ink font-bold text-ink"
                : cn(
                    "border-transparent font-medium hover:text-ink",
                    tab.value === "refunds" ? "text-danger" : "text-muted",
                  ),
            )}
          >
            {tab.label}
            {n !== null ? <span className="ml-1.5 tabular-nums">{count.format(n)}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
