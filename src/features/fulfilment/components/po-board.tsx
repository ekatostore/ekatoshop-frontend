import Link from "next/link";

import { KpiCard, KpiGrid, MobileRow, MobileRows, Pill } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatWhole } from "@/lib/format/money";

import { poEtaCell, poPill } from "../format";
import type { PoCounts } from "../queries";
import type { PurchaseOrder } from "../types";

const HEAD = "type-table-head whitespace-nowrap px-3 py-2.5 text-left";
const ETA_TONE = { ink: "text-secondary-text", bad: "text-signal-bad", muted: "text-muted" } as const;

function campaignCell(po: PurchaseOrder): string {
  if (!po.campaign_title) return "Restock";
  return po.campaign_code ? `${po.campaign_title} #${po.campaign_code}` : po.campaign_title;
}

/** Purchase orders: four counts, then the PO table (wireframe 17). Rows select the detail panel. */
export function PoBoard({
  counts,
  orders,
  selectedId,
  hrefFor,
  now,
}: {
  counts: PoCounts;
  orders: PurchaseOrder[];
  selectedId: string | null;
  hrefFor: (id: string) => string;
  now: Date;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <KpiGrid>
        <KpiCard size="md" label="Open POs" value={counts.open} />
        <KpiCard size="md" label="Awaiting deposit" value={counts.awaitingDeposit} tone="warn" />
        <KpiCard size="md" label="In production" value={counts.inProduction} tone="info" />
        <KpiCard size="md" label="Overdue vs lead time" value={counts.overdue ?? "-"} tone="bad" />
      </KpiGrid>

      {orders.length === 0 ? (
        <p className="rounded-card border border-border-card bg-surface px-5 py-8 text-center text-body text-secondary-text">
          No purchase orders yet. They’re issued from MOQ actions, or add one with Manual PO.
        </p>
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-card border border-border-card bg-surface md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-body">
                <thead className="border-border-hairline border-b bg-table-head">
                  <tr>
                    <th className={cn(HEAD, "pl-4")}>PO</th>
                    <th className={HEAD}>Campaign</th>
                    <th className={HEAD}>Supplier</th>
                    <th className={HEAD}>Units</th>
                    <th className={HEAD}>PO value</th>
                    <th className={HEAD}>Stage</th>
                    <th className={cn(HEAD, "pr-4")}>ETA</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((po) => {
                    const pill = poPill(po, now);
                    const eta = poEtaCell(po, now);
                    const selected = po.id === selectedId;
                    return (
                      <tr
                        key={po.id}
                        className={cn("border-border-hairline border-b last:border-0", selected ? "bg-accent/5" : "hover:bg-table-head")}
                        aria-selected={selected}
                      >
                        <td className="py-3 pr-3 pl-4 font-mono">
                          <Link href={hrefFor(po.id)} scroll={false} className="text-secondary-text hover:text-accent hover:underline">
                            {po.code}
                          </Link>
                        </td>
                        <td className="max-w-[200px] px-3 py-3 text-ink">{campaignCell(po)}</td>
                        <td className="px-3 py-3 text-ink">{po.supplier_name || "-"}</td>
                        <td className="px-3 py-3 font-mono text-ink">{po.units}</td>
                        <td className="whitespace-nowrap px-3 py-3 font-mono text-ink">{po.total_ghs ? `₵${formatWhole(po.total_ghs)}` : "-"}</td>
                        <td className="px-3 py-3">
                          <Pill tone={pill.tone} className="whitespace-nowrap rounded-input-sm px-1.5 font-semibold">
                            {pill.label}
                          </Pill>
                        </td>
                        <td className={cn("whitespace-nowrap py-3 pr-4 pl-3 font-mono", ETA_TONE[eta.tone])}>{eta.text}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <MobileRows>
            {orders.map((po) => {
              const pill = poPill(po, now);
              const eta = poEtaCell(po, now);
              return (
                <MobileRow
                  key={po.id}
                  href={hrefFor(po.id)}
                  selected={po.id === selectedId}
                  title={`${po.code} · ${campaignCell(po)}`}
                  trailing={po.total_ghs ? `₵${formatWhole(po.total_ghs)}` : "-"}
                  meta={
                    <>
                      {po.supplier_name || "-"} · <span className="font-mono">{po.units}u</span> ·{" "}
                      <span className={cn("font-mono", ETA_TONE[eta.tone])}>{eta.text}</span>
                    </>
                  }
                  status={
                    <Pill tone={pill.tone} className="rounded-input-sm px-1.5 font-semibold">
                      {pill.label}
                    </Pill>
                  }
                />
              );
            })}
          </MobileRows>
        </>
      )}
    </div>
  );
}
