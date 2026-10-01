"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { Checkbox, EmptyState, MobileRow, MobileRows, Pill } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatWhole } from "@/lib/format/money";
import { useSelectionStore } from "@/stores";
import { Undo2 } from "lucide-react";

import { destinationLabel, refundAge, refundPill } from "../format";
import type { Refund } from "../types";
import { FailedRefundDialog } from "./failed-refund-dialog";

const HEAD = "type-table-head whitespace-nowrap px-3 py-2.5 text-left";

/**
 * Refund queue table (wireframe 22). Queued rows can be ticked for a partial
 * payout; a failed row opens the resolve dialog. Phones get a stacked list.
 */
export function RefundsTable({
  refunds,
  selectable,
  canMoney,
  viewKey,
}: {
  refunds: Refund[];
  /** Ticks only make sense on the queued tab. */
  selectable: boolean;
  canMoney: boolean;
  /** Changes when tab/page changes - clears the selection. */
  viewKey: string;
}) {
  const selected = useSelectionStore((s) => s.selected.refunds);
  const toggle = useSelectionStore((s) => s.toggle);
  const setAll = useSelectionStore((s) => s.setAll);
  const clear = useSelectionStore((s) => s.clear);
  const [failing, setFailing] = useState<Refund | null>(null);
  const [now] = useState(() => new Date());

  useEffect(() => {
    clear("refunds");
  }, [viewKey, clear]);

  const ids = useMemo(() => refunds.map((r) => r.id), [refunds]);
  const allOn = ids.length > 0 && ids.every((id) => selected.includes(id));

  if (refunds.length === 0) {
    return (
      <div className="rounded-card border border-border-card bg-surface">
        <EmptyState icon={Undo2} title="Nothing here" description="No refunds are in this state right now." />
      </div>
    );
  }

  const action = (r: Refund) =>
    r.status === "failed" && canMoney ? () => setFailing(r) : undefined;

  return (
    <>
      <div className="hidden overflow-hidden rounded-card border border-border-card bg-surface md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse text-body">
            <thead className="border-border-hairline border-b">
              <tr>
                <th className={cn(HEAD, "w-10 pl-4")}>
                  {selectable ? (
                    <Checkbox
                      size="compact"
                      aria-label="Select every refund on this page"
                      checked={allOn}
                      onChange={(e) => setAll("refunds", e.target.checked ? ids : [])}
                    />
                  ) : null}
                </th>
                <th className={HEAD}>Order</th>
                <th className={HEAD}>Customer</th>
                <th className={HEAD}>Campaign</th>
                <th className={HEAD}>Amount</th>
                <th className={HEAD}>Destination</th>
                <th className={HEAD}>Status</th>
                <th className={cn(HEAD, "pr-4")}>Age</th>
              </tr>
            </thead>
            <tbody>
              {refunds.map((r) => {
                const pill = refundPill(r);
                const age = refundAge(r, now);
                const isOn = selected.includes(r.id);
                const open = action(r);
                return (
                  <tr key={r.id} className={cn("border-border-hairline border-b last:border-0", isOn ? "bg-accent/5" : "hover:bg-table-head")}>
                    <td className="py-3 pr-3 pl-4">
                      {selectable ? (
                        <Checkbox size="compact" aria-label={`Select ${r.order_code}`} checked={isOn} onChange={() => toggle("refunds", r.id)} />
                      ) : null}
                    </td>
                    <td className="px-3 py-3 font-mono">
                      <Link href={`/ops/money/refunds/${r.id}`} className="text-secondary-text hover:text-accent hover:underline">
                        {r.order_code}
                      </Link>
                    </td>
                    <td className="px-3 py-3 font-semibold text-ink">{r.customer_name || "-"}</td>
                    <td className="px-3 py-3 text-ink">
                      {r.campaign_title || "-"}
                      {r.campaign_code ? ` #${r.campaign_code}` : ""}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 font-mono text-ink">₵ {formatWhole(r.amount)}</td>
                    <td className="whitespace-nowrap px-3 py-3 font-mono text-secondary-text">{destinationLabel(r)}</td>
                    <td className="px-3 py-3">
                      {open ? (
                        <button type="button" onClick={open} className="rounded-input-sm focus-visible:outline-2 focus-visible:outline-accent" title="Resolve this refund">
                          <Pill tone={pill.tone} className="rounded-input-sm px-1.5 font-semibold hover:brightness-95">
                            {pill.label}
                          </Pill>
                        </button>
                      ) : (
                        <Pill tone={pill.tone} className="rounded-input-sm px-1.5 font-semibold">
                          {pill.label}
                        </Pill>
                      )}
                    </td>
                    <td className={cn("py-3 pr-4 pl-3 font-mono", age.urgent ? "text-signal-bad" : "text-secondary-text")}>{age.label}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <MobileRows>
        {refunds.map((r) => {
          const pill = refundPill(r);
          const age = refundAge(r, now);
          const isOn = selected.includes(r.id);
          return (
            <MobileRow
              key={r.id}
              selected={isOn}
              // Selectable rows stay plain so the checkbox isn't nested in a link.
              onClick={selectable ? undefined : action(r)}
              href={selectable || action(r) ? undefined : `/ops/money/refunds/${r.id}`}
              leading={
                selectable ? (
                  <span className="pt-0.5">
                    <Checkbox size="compact" aria-label={`Select ${r.order_code}`} checked={isOn} onChange={() => toggle("refunds", r.id)} />
                  </span>
                ) : undefined
              }
              title={r.customer_name || r.order_code}
              trailing={`₵ ${formatWhole(r.amount)}`}
              meta={
                <span className="font-mono">
                  {r.order_code} · {destinationLabel(r)} ·{" "}
                  <span className={age.urgent ? "text-signal-bad" : undefined}>{age.label}</span>
                </span>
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

      {failing ? <FailedRefundDialog open onClose={() => setFailing(null)} refund={failing} /> : null}
    </>
  );
}
