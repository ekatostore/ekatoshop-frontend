"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Dialog, Field, OptionGrid, Select, ToggleRow } from "@/components/ui";

import { staffCancelOrder } from "../actions";

const REASONS = [
  "Buyer asked to cancel",
  "Duplicate order",
  "Payment problem",
  "Can't deliver to this address",
  "Other",
];

/**
 * Cancel an order on the buyer's behalf and refund it. Allowed while the
 * campaign is short of its target and the money is still held - the same rule
 * as the buyer's own cancel. Proposed endpoint: POST orders/{id}/cancel/.
 */
export function CancelRefundDialog({
  open,
  onClose,
  orderId,
  code,
  amountLabel,
  units,
  campaignCode,
  methodLabel,
}: {
  open: boolean;
  onClose: () => void;
  orderId: string;
  code: string;
  /** "₵8,580". */
  amountLabel: string;
  units: number;
  campaignCode: string;
  /** "MTN MoMo" - where an original-method refund goes. */
  methodLabel: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [reason, setReason] = useState(REASONS[0] ?? "");
  const [refundTo, setRefundTo] = useState<"original" | "wallet">("original");
  const [notify, setNotify] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) setError(null);
  }, [open]);

  function submit() {
    setError(null);
    startTransition(async () => {
      const res = await staffCancelOrder(orderId, { reason, refundTo, notifyBuyer: notify });
      if (!res.ok) {
        setError(res.error.detail);
        return;
      }
      toast.success(res.data.refund_code ? `${code} cancelled · refund ${res.data.refund_code} queued` : `${code} cancelled`);
      onClose();
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onClose={pending ? () => undefined : onClose}
      size="md"
      hideClose
      title={`Cancel ${code} and refund`}
      description={`Refunds ${amountLabel} and takes ${units} ${units === 1 ? "unit" : "units"} off #${campaignCode}. This can't be undone.`}
      footer={
        <>
          <Button intent="ghost" size="desktop" onClick={onClose} disabled={pending}>
            Keep order
          </Button>
          <Button intent="danger" size="desktop" loading={pending} onClick={submit}>
            Cancel &amp; refund {amountLabel}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error ? <Callout tone="error">{error}</Callout> : null}
        <Field quiet label="Reason">
          {(f) => (
            <Select {...f} value={reason} onChange={(e) => setReason(e.target.value)}>
              {REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <div className="flex flex-col gap-1.5">
          <span className="font-medium text-label text-secondary-text">Refund to</span>
          <OptionGrid
            label="Refund to"
            value={refundTo}
            onValueChange={setRefundTo}
            options={[
              { value: "original", label: methodLabel, hint: "within 5 working days" },
              { value: "wallet", label: "Wallet credit", hint: "instant" },
            ]}
          />
        </div>
        <ToggleRow
          checked={notify}
          onCheckedChange={setNotify}
          title="Tell the buyer"
          hint="Sends the cancellation and refund notice over push and SMS."
        />
      </div>
    </Dialog>
  );
}
