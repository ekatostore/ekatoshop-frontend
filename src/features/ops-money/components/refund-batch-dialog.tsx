"use client";

import { TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Checkbox, Dialog } from "@/components/ui";
import { formatPesewasWhole, toPesewas } from "@/lib/format/money";

import { processRefunds, runRefundBatch } from "../actions";
import { providerLabel, REFUND_SLA_DAYS, refundPolicyDay } from "../format";
import type { Refund } from "../types";

const cedi = (p: number) => `₵ ${formatPesewasWhole(p)}`;

/**
 * "Process N queued refunds" (wireframe 23). Pays each buyer back to the
 * method they used. With no selection it runs the whole queue
 * (POST finance/refunds/run-batch/); with rows ticked it processes just those.
 */
export function RefundBatchDialog({
  open,
  onClose,
  refunds,
  mode,
  netFloat,
  queueTotal,
}: {
  open: boolean;
  onClose: () => void;
  /** The refunds that will be paid. */
  refunds: Refund[];
  /** `all` = the whole queue via run-batch; `selected` = these ids one by one. */
  mode: "all" | "selected";
  /** Paystack + holding cash, for "Balance after"; null when not visible to this role. */
  netFloat: string | null;
  /** Full queue size when `refunds` is a truncated first 200 (mode `all`). */
  queueTotal?: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [notify, setNotify] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) setError(null);
  }, [open]);

  const total = refunds.reduce((n, r) => n + toPesewas(r.amount), 0);
  const groups = new Map<string, { count: number; amount: number }>();
  for (const r of refunds) {
    const key = providerLabel(r.destination_provider);
    const g = groups.get(key) ?? { count: 0, amount: 0 };
    g.count += 1;
    g.amount += toPesewas(r.amount);
    groups.set(key, g);
  }
  const nearSla = refunds.filter((r) => r.escalated || refundPolicyDay(r) >= REFUND_SLA_DAYS - 1).length;
  const oldestDay = refunds.reduce((d, r) => Math.max(d, refundPolicyDay(r)), 0);
  const after = netFloat !== null ? toPesewas(netFloat) - total : null;
  const n = mode === "all" && queueTotal ? Math.max(queueTotal, refunds.length) : refunds.length;
  const truncated = n > refunds.length;

  function pay() {
    setError(null);
    startTransition(async () => {
      if (mode === "all") {
        const res = await runRefundBatch(notify);
        if (!res.ok) {
          setError(res.error.detail);
          return;
        }
        toast.success(`${res.data.count} refunds submitted · ₵${formatPesewasWhole(toPesewas(res.data.total_amount))}`);
      } else {
        const res = await processRefunds(refunds.map((r) => r.id));
        if (!res.ok) {
          setError(res.error.detail);
          return;
        }
        if (res.data.failed.length > 0) {
          toast.warning(`${res.data.processed} submitted, ${res.data.failed.length} couldn't start: ${res.data.failed[0]?.detail ?? ""}`);
        } else {
          toast.success(`${res.data.processed} refunds submitted`);
        }
      }
      onClose();
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onClose={pending ? () => undefined : onClose}
      size="lg"
      hideClose
      title={`Process ${n} ${mode === "selected" ? "selected" : "queued"} refund${n === 1 ? "" : "s"}`}
      description="Pays each buyer back to the method they used. Irreversible once submitted to the provider."
      footer={
        <>
          <Button intent="ghost" size="desktop" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button intent="critical" size="desktop" loading={pending} disabled={n === 0} onClick={pay}>
            {truncated ? `Pay out all ${n}` : `Pay out ₵${formatPesewasWhole(total)}`}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3.5">
        {error ? <Callout tone="error">{error}</Callout> : null}

        <div className="grid grid-cols-2 gap-2.5">
          <Figure label="Total to pay out" value={cedi(total)} />
          <Figure label="Balance after" value={after === null ? "-" : cedi(after)} warn={after !== null && after < 0} />
        </div>

        <div className="overflow-x-auto rounded-box border border-border-card">
          <table className="w-full min-w-[360px] border-collapse text-body">
            <thead className="bg-table-head">
              <tr className="border-border-hairline border-b">
                <th className="type-table-head px-3.5 py-2 text-left">Destination</th>
                <th className="type-table-head w-20 px-3 py-2 text-left">Count</th>
                <th className="type-table-head w-28 px-3.5 py-2 text-left">Amount</th>
              </tr>
            </thead>
            <tbody>
              {[...groups.entries()].map(([label, g]) => (
                <tr key={label} className="border-border-hairline border-b last:border-0">
                  <td className="px-3.5 py-2.5 text-ink">{label}</td>
                  <td className="px-3 py-2.5 font-mono text-ink">{g.count}</td>
                  <td className="px-3.5 py-2.5 font-mono text-ink">{formatPesewasWhole(g.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Checkbox size="compact" checked={notify} onChange={(e) => setNotify(e.target.checked)}>
          SMS each buyer on completion (<span className="font-mono text-accent">refund_completed</span>)
        </Checkbox>

        {truncated ? (
          <Callout tone="info">
            Figures cover the first {refunds.length} of {n}. The batch pays the whole queue.
          </Callout>
        ) : null}

        {nearSla > 0 ? (
          <div className="flex items-start gap-2 rounded-box border border-callout-warn-border bg-callout-warn px-3.5 py-2.5 text-body text-callout-warn-fg">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p>
              {nearSla} of these {nearSla === 1 ? "is" : "are"} on day {Math.min(oldestDay, REFUND_SLA_DAYS)} of the{" "}
              {REFUND_SLA_DAYS}-working-day policy.
            </p>
          </div>
        ) : null}
      </div>
    </Dialog>
  );
}

function Figure({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="rounded-box bg-table-head px-4 py-3">
      <p className="text-caption text-secondary-text">{label}</p>
      <p className={`font-bold font-mono text-display ${warn ? "text-signal-bad" : "text-ink"}`}>{value}</p>
    </div>
  );
}
