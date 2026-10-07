"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Dialog, Field, Input, Select } from "@/components/ui";

import { recordManualPayment } from "../actions";
import type { PaymentChannel } from "../types";

/** Money collected off-platform (WhatsApp, walk-in). POST orders/{id}/record-payment/. */
export function RecordPaymentDialog({
  open,
  onClose,
  orderId,
  totalLabel,
}: {
  open: boolean;
  onClose: () => void;
  orderId: string;
  totalLabel: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [amount, setAmount] = useState("");
  const [channel, setChannel] = useState<PaymentChannel>("mobile_money");
  const [reference, setReference] = useState("");
  // MoMo: the number that paid - refunds go back to it (required for Mobile Money).
  const [payerPhone, setPayerPhone] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit() {
    setError(null);
    startTransition(async () => {
      const res = await recordManualPayment(orderId, {
        amount: amount.trim() || undefined,
        channel,
        reference: reference.trim() || undefined,
        note: note.trim() || undefined,
        payer_phone: channel === "mobile_money" ? payerPhone.trim() : undefined,
      });
      if (!res.ok) {
        setError(res.error.fieldErrors?.payer_phone?.[0] ?? res.error.detail);
        return;
      }
      toast.success((res.data as { status?: string } | undefined)?.status === "awaiting_approval" ? "Sent for a second approval (Money → Approvals)" : "Payment recorded");
      onClose();
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onClose={pending ? () => undefined : onClose}
      hideClose
      title="Record a payment"
      description="For money collected outside Paystack. It's confirmed straight away and counts towards MOQ."
      footer={
        <>
          <Button intent="ghost" size="desktop" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button size="desktop" loading={pending} onClick={submit}>
            Record payment
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {error ? <Callout tone="error">{error}</Callout> : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field quiet label="Amount" hint={`Leave blank for the order total (${totalLabel}).`}>
            {(f) => (
              <Input {...f} value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder={totalLabel} />
            )}
          </Field>
          <Field quiet label="Channel">
            {(f) => (
              <Select {...f} value={channel} onChange={(e) => setChannel(e.target.value as PaymentChannel)}>
                <option value="mobile_money">Mobile money</option>
                <option value="bank">Bank transfer</option>
                <option value="card_hosted">Card</option>
                <option value="wallet">Wallet</option>
              </Select>
            )}
          </Field>
        </div>
        {channel === "mobile_money" ? (
          <Field quiet label="Paying MoMo number" hint="The number the money came from. Refunds go back to this number.">
            {(f) => <Input {...f} value={payerPhone} onChange={(e) => setPayerPhone(e.target.value)} inputMode="tel" placeholder="024 000 0000" />}
          </Field>
        ) : null}
        <Field quiet label="Reference (optional)">
          {(f) => <Input {...f} value={reference} onChange={(e) => setReference(e.target.value)} />}
        </Field>
        <Field quiet label="Note (optional)">
          {(f) => <Input {...f} value={note} onChange={(e) => setNote(e.target.value)} />}
        </Field>
      </div>
    </Dialog>
  );
}
