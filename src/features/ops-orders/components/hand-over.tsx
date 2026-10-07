"use client";

import { PackageCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Input } from "@/components/ui";

import { handOverOrder } from "../handover-actions";

/** Proof of delivery: enter the buyer's 6-digit code to mark the order delivered. */
export function HandOver({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  function submit() {
    setError(null);
    start(async () => {
      const r = await handOverOrder(orderId, code.trim());
      if (!r.ok) return setError(Object.values(r.error.fieldErrors ?? {}).flat()[0] ?? r.error.detail);
      toast.success("Handed over - delivered");
      router.refresh();
    });
  }
  return (
    <section className="flex flex-col gap-2 rounded-card border border-signal-good/40 bg-signal-good/5 p-4">
      <p className="flex items-center gap-2 font-bold text-body text-ink">
        <PackageCheck className="size-4 text-signal-good" aria-hidden /> Ready for handover
      </p>
      <p className="text-caption text-secondary-text">Ask the buyer for the code in their Ekatostore app (or SMS) once they have the item.</p>
      <div className="flex flex-wrap gap-2">
        <Input inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Buyer’s 6-digit code" className="w-48" />
        <Button intent="primary" size="desktop" loading={pending} disabled={code.trim().length !== 6} onClick={submit}>Hand over</Button>
      </div>
      {error ? <Callout tone="error">{error}</Callout> : null}
    </section>
  );
}
