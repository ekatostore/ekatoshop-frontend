"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Dialog, Field, Select } from "@/components/ui";

import { advancePOStage } from "../actions";
import { PO_STAGES, stagesAfter } from "../format";
import type { POStage, PurchaseOrder } from "../types";
import { ConfirmDepositDialog } from "./confirm-deposit-dialog";

/** PO detail actions: confirm the deposit / balance payment (money guard) and advance the stage (shipments:edit). */
export function PoActions({
  po,
  canMoney,
  canEdit,
}: {
  po: PurchaseOrder;
  canMoney: boolean;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [payOpen, setPayOpen] = useState(false);

  const nextStages = stagesAfter(po.stage, PO_STAGES);
  const [stageOpen, setStageOpen] = useState(false);
  const [toStage, setToStage] = useState<POStage | "">(nextStages[0]?.value ?? "");
  const [stageError, setStageError] = useState<string | null>(null);

  const needsDeposit = po.stage === "issued" || po.stage === "deposit_sent";
  const hasBalance = po.payments.some((p) => p.kind === "balance");
  const kind = needsDeposit ? "deposit" : "balance";

  function advance() {
    setStageError(null);
    if (!toStage) return;
    startTransition(async () => {
      const res = await advancePOStage(po.id, toStage);
      if (!res.ok) {
        setStageError(res.error.detail);
        return;
      }
      setStageOpen(false);
      toast.success("Stage advanced");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      {canMoney && (needsDeposit || (!hasBalance && po.stage !== "received")) ? (
        <Button size="desktop" onClick={() => setPayOpen(true)}>
          {needsDeposit ? "Mark deposit confirmed" : "Record balance payment"}
        </Button>
      ) : null}
      {canEdit && nextStages.length > 0 ? (
        <Button intent="ghost" size="desktop" onClick={() => setStageOpen(true)}>
          Advance stage
        </Button>
      ) : null}

      {payOpen ? (
        <ConfirmDepositDialog open onClose={() => setPayOpen(false)} po={po} kind={kind} canAdvance={canEdit} />
      ) : null}

      <Dialog
        open={stageOpen}
        onClose={() => setStageOpen(false)}
        title="Advance PO stage"
        footer={
          <>
            <Button intent="ghost" onClick={() => setStageOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button loading={pending} disabled={!toStage} onClick={advance}>
              Advance
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          {stageError ? <Callout tone="error">{stageError}</Callout> : null}
          <Field label="Move to">
            {(f) => (
              <Select {...f} value={toStage} onChange={(e) => setToStage(e.target.value as POStage)}>
                {nextStages.map((stage) => (
                  <option key={stage.value} value={stage.value}>
                    {stage.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
      </Dialog>
    </div>
  );
}
