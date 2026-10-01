"use client";

import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui";
import { buttonVariants } from "@/components/ui/variants";
import { useSelectionStore } from "@/stores";

import type { Refund } from "../types";
import { RefundBatchDialog } from "./refund-batch-dialog";

/**
 * "Reconcile with MoMo statement" · "Process N queued". With queued rows
 * ticked, the button processes just those.
 */
export function RefundHeaderActions({
  queued,
  queuedCount,
  canMoney,
  canReconcile,
  netFloat,
}: {
  /** Every queued refund (up to 200) - the batch breakdown. */
  queued: Refund[];
  queuedCount: number;
  canMoney: boolean;
  canReconcile: boolean;
  netFloat: string | null;
}) {
  const [open, setOpen] = useState(false);
  const selectedIds = useSelectionStore((s) => s.selected.refunds);
  const picked = queued.filter((r) => selectedIds.includes(r.id));
  const mode = picked.length > 0 ? "selected" : "all";

  return (
    <>
      {canReconcile ? (
        <Link href="/ops/ledger/reconciliations" className={buttonVariants({ intent: "ghost", size: "desktop", className: "flex-1 sm:flex-none" })}>
          Reconcile with MoMo statement
        </Link>
      ) : null}
      {canMoney ? (
        <Button size="desktop" disabled={queuedCount === 0} onClick={() => setOpen(true)} className="flex-1 sm:flex-none">
          {mode === "selected" ? `Process ${picked.length} selected` : `Process ${queuedCount} queued`}
        </Button>
      ) : null}
      {canMoney ? (
        <RefundBatchDialog
          open={open}
          onClose={() => setOpen(false)}
          refunds={mode === "selected" ? picked : queued}
          mode={mode}
          netFloat={netFloat}
          queueTotal={queuedCount}
        />
      ) : null}
    </>
  );
}
