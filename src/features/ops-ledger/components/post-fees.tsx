"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Dialog } from "@/components/ui";
import { formatGhs } from "@/lib/format/money";

import { postFees } from "../actions";

/** Recognise Paystack collection fees into the ledger (MONEY - Owner/Finance). */
export function PostFees({ canMoney }: { canMoney: boolean }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!canMoney) return null;

  function run() {
    setError(null);
    startTransition(async () => {
      const res = await postFees();
      if (!res.ok) {
        setError(res.error.detail);
        return;
      }
      setOpen(false);
      toast.success(`Posted ${res.data.posted} fee entr${res.data.posted === 1 ? "y" : "ies"} · ${formatGhs(res.data.total)}`);
    });
  }

  return (
    <>
      <Button intent="ghost" size="desktop" onClick={() => setOpen(true)}>
        Post collection fees
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Post collection fees?"
        description="Recognises outstanding Paystack collection fees into the ledger."
        footer={
          <>
            <Button intent="ghost" onClick={() => setOpen(false)} disabled={pending}>Cancel</Button>
            <Button loading={pending} onClick={run}>Post fees</Button>
          </>
        }
      >
        {error ? <Callout tone="error">{error}</Callout> : null}
      </Dialog>
    </>
  );
}
