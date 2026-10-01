"use client";

import { Search, Users } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { Button, Checkbox, EmptyState, FilterSelect, PageLinks, Pill } from "@/components/ui";
import { buttonVariants } from "@/components/ui/variants";
import { methodRefLabel, paymentPill, primaryPayment } from "@/features/ops-orders/format";
import type { AdminOrder } from "@/features/ops-orders/types";
import { cn } from "@/lib/cn";
import { formatWhole } from "@/lib/format/money";
import { formatNational } from "@/lib/format/phone";
import { useSelectionStore } from "@/stores";

import { shortCode, tierBands } from "../metrics";
import type { CampaignAdmin } from "../types";
import { NudgeComposer } from "./nudge-composer";

const PAYMENT_FILTERS = [
  { value: "", label: "All" },
  { value: "paid", label: "Paid" },
  { value: "confirming", label: "Confirming" },
  { value: "failed", label: "Payment failed" },
];

const HEAD = "type-table-head whitespace-nowrap px-3 py-2.5 text-left";
const count = new Intl.NumberFormat("en-GH");

/**
 * Participants in one campaign (wireframe 12): everyone with an order on it,
 * their tier, what they paid and how. Tick rows to message just them through
 * the nudge composer. The URL owns search, filters and page; the selection
 * store owns ticks and is cleared whenever the view changes.
 */
export function ParticipantsView({
  campaign,
  orders,
  total,
  page,
  pageSize,
  canMessage,
}: {
  campaign: CampaignAdmin;
  orders: AdminOrder[];
  total: number;
  page: number;
  pageSize: number;
  canMessage: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [term, setTerm] = useState(params.get("search") ?? "");
  const [composerOpen, setComposerOpen] = useState(false);

  const selected = useSelectionStore((s) => s.selected.participants);
  const toggle = useSelectionStore((s) => s.toggle);
  const setAll = useSelectionStore((s) => s.setAll);
  const clear = useSelectionStore((s) => s.clear);

  const viewKey = params.toString();
  useEffect(() => {
    clear("participants");
  }, [viewKey, clear]);

  const bands = useMemo(() => tierBands(campaign.tiers), [campaign.tiers]);
  const tierOptions = [{ value: "", label: "All" }, ...bands.map((b) => ({ value: b.tier.id, label: `T${b.index} · ${formatWhole(b.tier.unit_price_ghs)}` }))];

  function setParam(updates: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (!value) next.delete(key);
      else next.set(key, value);
    }
    if (!("page" in updates)) next.delete("page");
    const q = next.toString();
    router.push(q ? `${pathname}?${q}` : pathname);
  }

  const hrefFor = (p: number) => {
    const next = new URLSearchParams(params.toString());
    next.set("page", String(p));
    return `${pathname}?${next.toString()}`;
  };

  const pageIds = orders.map((o) => o.id);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selected.includes(id));
  const selection = useMemo(() => {
    const picked = orders.filter((o) => selected.includes(o.id));
    const customerIds = [...new Set(picked.map((o) => o.customer))];
    return customerIds.length > 0 ? { customerIds, count: customerIds.length } : null;
  }, [orders, selected]);

  const code = shortCode(campaign.code);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <section className="overflow-hidden rounded-card border border-border-card bg-surface">
      <header className="flex flex-wrap items-end justify-between gap-3 border-border-hairline border-b px-5 py-4">
        <div className="min-w-0">
          <p className="text-caption text-secondary-text">
            <Link href="/ops/campaigns" className="hover:text-ink hover:underline">
              Campaigns
            </Link>
            <span className="mx-1">/</span>
            <Link href={`/ops/campaigns/${campaign.id}`} className="hover:text-ink hover:underline">
              #{code}
            </Link>
            <span className="mx-1">/</span>Participants
          </p>
          <h1 className="font-bold text-heading text-ink">
            {count.format(campaign.participants_count)} participants · {count.format(campaign.committed_units)} units
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={`/api/v1/platform/export/orders/?campaign=${campaign.id}`}
            download
            className={buttonVariants({ intent: "ghost", size: "desktop" })}
          >
            Export CSV
          </a>
          {canMessage ? (
            <Button size="desktop" onClick={() => setComposerOpen(true)}>
              {selection ? "Message selected" : "Message all"}
            </Button>
          ) : null}
        </div>
      </header>

      <div className="flex flex-col gap-3 bg-background-desktop p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <form
            role="search"
            className="w-full sm:w-60"
            onSubmit={(e) => {
              e.preventDefault();
              setParam({ search: term.trim() || null });
            }}
          >
            <label className="flex h-input-mobile items-center gap-2 rounded-input-sm border border-border bg-surface px-3 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15 lg:h-input-desktop">
              <Search className="size-3.5 shrink-0 text-muted" aria-hidden />
              <input
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Name or phone…"
                aria-label="Search participants by name or phone"
                className="min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-muted"
              />
            </label>
          </form>
          <FilterSelect
            label="Payment"
            value={params.get("payment") ?? ""}
            options={PAYMENT_FILTERS}
            onChange={(e) => setParam({ payment: e.target.value || null })}
          />
          <FilterSelect
            label="Tier"
            value={params.get("tier") ?? ""}
            options={tierOptions}
            onChange={(e) => setParam({ tier: e.target.value || null })}
          />
          <span className="ml-auto font-mono text-caption text-secondary-text" aria-live="polite">
            {selected.length} selected
          </span>
        </div>

        {orders.length === 0 ? (
          <div className="rounded-card border border-border-card bg-surface">
            <EmptyState icon={Users} title="No participants match" description="Clear the search or a filter." />
          </div>
        ) : (
          <div className="overflow-hidden rounded-card border border-border-card bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] border-collapse text-body">
                <thead className="border-border-hairline border-b">
                  <tr>
                    <th className={cn(HEAD, "w-10 pl-4")}>
                      <Checkbox
                        size="compact"
                        aria-label="Select every participant on this page"
                        checked={allOnPage}
                        onChange={(e) => setAll("participants", e.target.checked ? pageIds : [])}
                      />
                    </th>
                    <th className={HEAD}>Order</th>
                    <th className={HEAD}>Customer</th>
                    <th className={HEAD}>Phone</th>
                    <th className={HEAD}>Qty</th>
                    <th className={HEAD}>Tier</th>
                    <th className={HEAD}>Paid</th>
                    <th className={HEAD}>Method / Ref</th>
                    <th className={cn(HEAD, "pr-4")}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => {
                    const band = bands.find((b) => b.tier.id === order.chosen_tier);
                    const tierNo = band?.index ?? order.tier_sequence;
                    const pill = paymentPill(order);
                    const isSelected = selected.includes(order.id);
                    return (
                      <tr
                        key={order.id}
                        className={cn(
                          "border-border-hairline border-b last:border-0",
                          isSelected ? "bg-accent/5" : "hover:bg-table-head",
                        )}
                      >
                        <td className="py-3 pr-3 pl-4">
                          <Checkbox
                            size="compact"
                            aria-label={`Select ${order.code}`}
                            checked={isSelected}
                            onChange={() => toggle("participants", order.id)}
                          />
                        </td>
                        <td className="px-3 py-3 font-mono">
                          <Link href={`/ops/orders/${order.id}`} className="text-accent hover:underline">
                            {order.code}
                          </Link>
                        </td>
                        <td className="px-3 py-3 font-semibold text-ink">{order.customer_name || "-"}</td>
                        <td className="px-3 py-3 font-mono">
                          {order.customer_phone ? (
                            <a href={`tel:${order.customer_phone}`} className="text-accent hover:underline">
                              {formatNational(order.customer_phone)}
                            </a>
                          ) : (
                            "-"
                          )}
                        </td>
                        <td className="px-3 py-3 font-mono text-ink">{order.quantity}</td>
                        <td className="whitespace-nowrap px-3 py-3 font-mono text-ink">
                          {tierNo ? `T${tierNo} · ` : ""}
                          {formatWhole(order.unit_price_locked)}
                        </td>
                        <td className={cn("px-3 py-3 font-mono", pill.tone === "bad" ? "text-secondary-text" : "text-ink")}>
                          {formatWhole(order.total_amount)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 font-mono text-secondary-text">
                          {methodRefLabel(primaryPayment(order.payments))}
                        </td>
                        <td className="py-3 pr-4 pl-3">
                          <Pill tone={pill.tone} className="rounded-input-sm px-1.5 font-semibold">
                            {pill.label}
                          </Pill>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between gap-3 border-border-hairline border-t bg-table-footer px-4 py-2.5">
              <span className="font-mono text-caption text-secondary-text">
                Showing {orders.length} of {count.format(total)}
              </span>
              <PageLinks page={page} totalPages={totalPages} hrefFor={hrefFor} />
            </div>
          </div>
        )}
      </div>

      {canMessage ? (
        <NudgeComposer
          open={composerOpen}
          onClose={() => setComposerOpen(false)}
          campaign={campaign}
          selection={selection}
        />
      ) : null}
    </section>
  );
}
