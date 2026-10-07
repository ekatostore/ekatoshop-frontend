"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout } from "@/components/ui";

import { processRefund } from "../actions";
import type { Refund } from "../types";
import { FailedRefundDialog } from "./failed-refund-dialog";

/** Refund detail actions: process a queued refund, or open the failed-refund resolver. */
export function RefundActions({ refund, canMoney }: { refund: Refund; canMoney: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [resolveOpen, setResolveOpen] = useState(false);

  if (!canMoney) return null;

  function process() {
    setError(null);
    startTransition(async () => {
      const res = await processRefund(refund.id);
      if (!res.ok) {
        setError(res.error.detail);
        return;
      }
      toast.success(res.data === "awaiting_approval" ? "Sent for a second approval (Money → Approvals)" : "Refund submitted to the provider");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      {error ? <Callout tone="error" className="w-full">{error}</Callout> : null}
      {refund.status === "queued" && refund.held_for_review ? (
        <Callout tone="warn" className="w-full">
          Held for review: {refund.review_reason || "needs a check"}. Sending it records your approval.
        </Callout>
      ) : null}
      {refund.status === "queued" ? (
        <Button size="desktop" loading={pending} onClick={process}>
          {refund.held_for_review ? "Approve and send" : "Process now"}
        </Button>
      ) : null}
      {refund.status === "failed" ? (
        <Button intent="danger" size="desktop" onClick={() => setResolveOpen(true)}>
          Resolve failure
        </Button>
      ) : null}
      {refund.status === "failed" ? (
        <FailedRefundDialog open={resolveOpen} onClose={() => setResolveOpen(false)} refund={refund} />
      ) : null}
    </div>
  );
}
