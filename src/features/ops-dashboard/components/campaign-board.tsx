import { Megaphone } from "lucide-react";
import Link from "next/link";

import { Pill } from "@/components/ui";
import { SegmentedBar } from "@/features/ops-campaigns/components/segmented-bar";
import type { FacetCount } from "@/features/ops-campaigns/types";
import { cn } from "@/lib/cn";

import type { BoardRow, BoardTab } from "../types";
import { CategoryFilter, ExportCsvButton } from "./board-toolbar";

export interface BoardTabItem {
  value: BoardTab;
  label: string;
  count: number;
}

const CLOSES_TONE = {
  urgent: "text-signal-warn",
  normal: "text-accent",
  closed: "text-secondary-text",
} as const;

/**
 * Tabbed campaign table from the dashboard design: status tabs + category /
 * CSV tools, then ID · Campaign · MOQ progress · Tier/price · Held · Closes ·
 * Status. Fixed column widths from lg up; below that it keeps a 880px minimum
 * and scrolls sideways inside the card so the page never does.
 */
export function CampaignBoard({
  tabs,
  tab,
  rows,
  categories,
  category,
  exportHref,
  footer,
}: {
  tabs: BoardTabItem[];
  tab: BoardTab;
  rows: BoardRow[];
  categories: FacetCount[];
  category?: string;
  /** Server CSV for this tab + category; omit to hide the button. */
  exportHref?: string;
  footer?: React.ReactNode;
}) {
  const tabHref = (value: BoardTab) => {
    const q = new URLSearchParams();
    if (value !== "all") q.set("tab", value);
    if (category) q.set("category", category);
    const query = q.toString();
    return query ? `/ops?${query}` : "/ops";
  };

  return (
    <section className="overflow-hidden rounded-card border border-border-card bg-surface" aria-label="Campaigns">
      <div className="flex flex-col gap-2 border-b border-border px-3.5 pt-2 sm:flex-row sm:items-center sm:justify-between sm:pb-0">
        <nav className="hide-scrollbar -mx-1 flex gap-4 overflow-x-auto px-1" aria-label="Campaign status">
          {tabs.map((t) => {
            const active = t.value === tab;
            return (
              <Link
                key={t.value}
                href={tabHref(t.value)}
                scroll={false}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px shrink-0 whitespace-nowrap border-b-2 pt-2 pb-2.5 text-body-sm transition-colors duration-150",
                  active
                    ? "border-accent font-semibold text-ink"
                    : "border-transparent text-secondary-text hover:text-ink",
                )}
              >
                {t.label} <span className="tabular-nums">{t.count}</span>
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-2 pb-2.5 sm:pb-0">
          <CategoryFilter categories={categories} />
          {exportHref ? <ExportCsvButton href={exportHref} /> : null}
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-4 py-14 text-center">
          <Megaphone className="size-6 text-muted" aria-hidden />
          <p className="font-semibold text-title text-ink">No campaigns here</p>
          <p className="max-w-sm text-body text-secondary-text">
            {category ? "Nothing in this category for this tab. Clear the category filter to see everything." : "Campaigns you publish show up on this board."}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] table-fixed border-collapse text-body-sm">
            <colgroup>
              <col className="w-[8%]" />
              <col className="w-[23%]" />
              <col className="w-[18%]" />
              <col className="w-[12%]" />
              <col className="w-[11%]" />
              <col className="w-[11%]" />
              <col className="w-[10%]" />
            </colgroup>
            <thead className="bg-table-head">
              <tr className="border-b border-border">
                {["ID", "Campaign", "MOQ progress", "Tier / price", "Held", "Closes", "Status"].map((h) => (
                  <th
                    key={h}
                    scope="col"
                    title={h === "Held" ? "Paid and still held in escrow (GHS). On a failed campaign: not yet refunded." : undefined}
                    className="type-table-head px-3.5 py-2.5 text-left first:pl-3.5"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.id}
                  className="group relative border-b border-border-hairline transition-colors duration-100 last:border-0 hover:bg-table-footer"
                >
                  <td className="px-3.5 py-2 font-mono text-caption text-secondary-text">{row.code}</td>
                  <td className="truncate px-3.5 py-2">
                    <Link
                      href={`/ops/campaigns/${row.id}`}
                      className="font-semibold text-ink after:absolute after:inset-0 hover:text-accent focus-visible:outline-offset-0"
                    >
                      {row.title}
                    </Link>
                  </td>
                  <td className="px-3.5 py-2">
                    <div className="flex max-w-[160px] flex-col gap-1">
                      <SegmentedBar
                        value={row.committed}
                        max={row.moq}
                        tone={row.progressTone}
                        label={`${row.committed} of ${row.moq} units`}
                      />
                      <span
                        className={cn(
                          "font-mono text-[10.5px] leading-[13px] tabular-nums",
                          row.progressTone === "bad" ? "text-signal-bad" : "text-secondary-text",
                        )}
                      >
                        {row.committed} / {row.moq}
                      </span>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-2 font-mono text-caption text-ink tabular-nums">
                    {row.tierLabel}
                    {row.tierPrice ? <span className="text-muted"> · </span> : null}
                    {row.tierPrice}
                  </td>
                  <td
                    className={cn(
                      "whitespace-nowrap px-3.5 py-2 font-mono text-caption tabular-nums",
                      row.statusTone === "bad" ? "text-signal-bad" : "text-ink",
                    )}
                  >
                    {row.held}
                  </td>
                  <td className={cn("whitespace-nowrap px-3.5 py-2 font-mono text-caption tabular-nums", CLOSES_TONE[row.closes.tone])}>
                    {row.closes.label}
                  </td>
                  <td className="px-3.5 py-2 pr-2">
                    <Pill tone={row.statusTone} className="whitespace-nowrap rounded-input-sm px-1.5 text-[10.5px] leading-4">
                      {row.statusLabel}
                    </Pill>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {footer ? <div className="border-t border-border-hairline px-3.5 py-2.5">{footer}</div> : null}
    </section>
  );
}
