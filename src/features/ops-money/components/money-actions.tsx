"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Dialog, Field, Input } from "@/components/ui";
import { formatGhs } from "@/lib/format/money";

import { runRefundBatch, sweepToBank } from "../actions";

/** The MONEY buttons on the money page - which one shows depends on the tab. */
export function MoneyActions({ tab, canMoney }: { tab: "refunds" | "transfers"; canMoney: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [batchOpen, setBatchOpen] = useState(false);
  const [sweepOpen, setSweepOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [fee, setFee] = useState("8.00");

  if (!canMoney) return null;

  function batch() {
    setError(null);
    startTransition(async () => {
      const res = await runRefundBatch();
      if (!res.ok) {
        setError(res.error.detail);
        return;
      }
      setBatchOpen(false);
      toast.success(`Batch run - ${res.data.count} refund(s), ${formatGhs(res.data.total_amount)}`);
      router.refresh();
    });
  }

  function sweep() {
    setError(null);
    if (!amount.trim()) return;
    startTransition(async () => {
      const res = await sweepToBank(amount.trim(), fee.trim());
      if (!res.ok) {
        setError(res.error.detail);
        return;
      }
      setSweepOpen(false);
      toast.success("Sweep started");
      router.refresh();
    });
  }

  if (tab === "refunds") {
    return (
      <>
        <Button size="desktop" onClick={() => setBatchOpen(true)}>
          Run payout batch
        </Button>
        <Dialog
          open={batchOpen}
          onClose={() => setBatchOpen(false)}
          title="Run the queued-refund batch?"
          description="Processes every queued refund: back to the payments that paid (split across them when one isn’t enough), or by MoMo transfer when they can’t cover it."
          footer={
            <>
              <Button intent="ghost" onClick={() => setBatchOpen(false)} disabled={pending}>Cancel</Button>
              <Button loading={pending} onClick={batch}>Run batch</Button>
            </>
          }
        >
          {error ? <Callout tone="error">{error}</Callout> : null}
        </Dialog>
      </>
    );
  }

  return (
    <>
      <Button size="desktop" onClick={() => setSweepOpen(true)}>
        Sweep to bank
      </Button>
      <Dialog
        open={sweepOpen}
        onClose={() => setSweepOpen(false)}
        title="Sweep Paystack balance to bank"
        footer={
          <>
            <Button intent="ghost" onClick={() => setSweepOpen(false)} disabled={pending}>Cancel</Button>
            <Button loading={pending} disabled={!amount.trim()} onClick={sweep}>Sweep</Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          {error ? <Callout tone="error">{error}</Callout> : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Amount">
              {(f) => <Input {...f} value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="0.00" />}
            </Field>
            <Field label="Transfer fee">
              {(f) => <Input {...f} value={fee} onChange={(e) => setFee(e.target.value)} inputMode="decimal" />}
            </Field>
          </div>
        </div>
      </Dialog>
    </>
  );
}
