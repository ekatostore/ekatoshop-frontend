"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Dialog, Field, Input, Select, ToggleRow } from "@/components/ui";

import { holdOrder } from "../actions";
import { HOLD_REASONS, type HoldReasonCode } from "../format";

/**
 * Put one order on hold (or release it). The buyer keeps their locked tier and
 * the money stays held - the order is just skipped when its batch goes out.
 * POST orders/{id}/hold/.
 */
export function HoldOrderDialog({
  open,
  onClose,
  orderId,
  code,
  isHeld,
}: {
  open: boolean;
  onClose: () => void;
  orderId: string;
  code: string;
  isHeld: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [reason, setReason] = useState<HoldReasonCode>("address_unconfirmed");
  const [note, setNote] = useState("");
  const [notify, setNotify] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setError(null);
      setNotify(true);
    }
  }, [open]);

  function submit() {
    setError(null);
    const label = HOLD_REASONS.find((r) => r.value === reason)?.label ?? "";
    startTransition(async () => {
      const res = await holdOrder(orderId, {
        held: !isHeld,
        reason: label,
        reasonCode: reason,
        note: note.trim(),
        notifyBuyer: notify,
      });
      if (!res.ok) {
        setError(res.error.detail);
        return;
      }
      toast.success(isHeld ? `${code} released from hold` : `${code} is on hold`);
      setNote("");
      onClose();
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onClose={pending ? () => undefined : onClose}
      hideClose
      title={isHeld ? `Release ${code} from hold` : `Put ${code} on hold`}
      description={
        isHeld
          ? "The order goes back into its batch and ships with the next dispatch."
          : "Holds this one order. The buyer keeps their locked tier and the money stays held - the order is simply skipped when the batch is dispatched."
      }
      footer={
        <>
          <Button intent="ghost" size="desktop" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button size="desktop" loading={pending} onClick={submit}>
            {isHeld ? "Release hold" : "Put on hold"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error ? <Callout tone="error">{error}</Callout> : null}
        {isHeld ? null : (
          <>
            <Field quiet label="Reason">
              {(f) => (
                <Select {...f} value={reason} onChange={(e) => setReason(e.target.value as HoldReasonCode)}>
                  {HOLD_REASONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field quiet label="Note for the activity log" hint="Visible to staff only.">
              {(f) => (
                <Input
                  {...f}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. Buyer asked to change delivery address first"
                />
              )}
            </Field>
          </>
        )}
        <ToggleRow
          checked={notify}
          onCheckedChange={setNotify}
          title={isHeld ? "Tell the buyer their order is moving again" : "Tell the buyer their order is on hold"}
          hint={isHeld ? "Sends an update over push and SMS." : "Sends the on_hold template over push and SMS."}
        />
      </div>
    </Dialog>
  );
}
