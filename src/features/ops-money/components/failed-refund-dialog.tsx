"use client";

import { format, parseISO } from "date-fns";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Dialog, Field, Input, RadioCards, Textarea } from "@/components/ui";
import { buttonVariants } from "@/components/ui/variants";
import { formatWhole } from "@/lib/format/money";
import { formatNational, isValidPhone, toE164 } from "@/lib/format/phone";

import { getRefundBuyer, resolveRefund, sendPayoutLink, type RefundBuyer } from "../actions";
import type { Refund } from "../types";

type Choice = "link" | "manual" | "credit";

/**
 * Resolve a failed refund (wireframe 23b). Three routes:
 *  - Ask the buyer for a new payout number: texts the secure payout-link
 *    (engagement/customers/{id}/payout-link/); once they update it, retry.
 *  - Enter a number manually: resolve `manual_number` (resets attempts and
 *    retries). The design requires a support note and Owner approval.
 *  - Convert to store credit: resolve `store_credit`.
 * Buyer, phone and customer id come from the order (the refund doesn't carry them).
 */
export function FailedRefundDialog({
  open,
  onClose,
  refund,
}: {
  open: boolean;
  onClose: () => void;
  refund: Refund;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [choice, setChoice] = useState<Choice>("link");
  const [buyer, setBuyer] = useState<RefundBuyer | null>(null);
  const [number, setNumber] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setChoice("link");
    let cancelled = false;
    getRefundBuyer(refund.order).then((res) => {
      if (!cancelled && res.ok) setBuyer(res.data);
    });
    return () => {
      cancelled = true;
    };
  }, [open, refund.order]);

  const name = buyer?.name ?? refund.customer_name ?? "Buyer";
  const phone = buyer?.phone ?? refund.customer_phone ?? null;
  const customerId = buyer?.customerId ?? refund.customer_id ?? null;
  const lastAttempt = refund.last_attempt_at ? ` · last ${format(parseISO(refund.last_attempt_at), "d MMM")}` : "";
  const manualValid = isValidPhone(number) && note.trim().length >= 5;

  function submit() {
    setError(null);
    startTransition(async () => {
      if (choice === "link") {
        if (!customerId) {
          setError("Couldn't find the buyer for this refund. Open the order and send the link from the customer profile.");
          return;
        }
        const res = await sendPayoutLink(customerId);
        if (!res.ok) {
          setError(res.error.detail);
          return;
        }
        toast.success(`Update link sent to ${name}. Retry the refund once they've changed their number.`);
      } else if (choice === "manual") {
        const res = await resolveRefund(refund.id, "manual_number", toE164(number) ?? number, note.trim());
        if (!res.ok) {
          setError(res.error.fieldErrors?.new_number?.[0] ?? res.error.detail);
          return;
        }
        toast.success(`New number saved; ${refund.code} is being retried`);
      } else {
        const res = await resolveRefund(refund.id, "store_credit", "");
        if (!res.ok) {
          setError(res.error.detail);
          return;
        }
        toast.success(res.data === "awaiting_approval" ? "Sent for a second approval (Money → Approvals)" : `${refund.code} converted to wallet credit`);
      }
      onClose();
      router.refresh();
    });
  }

  const primary = choice === "link" ? "Send update link" : choice === "manual" ? "Save number & retry" : "Convert to credit";

  return (
    <Dialog
      open={open}
      onClose={pending ? () => undefined : onClose}
      size="md"
      hideClose
      title={`Failed refund - ${refund.code}`}
      description={
        <span className="text-signal-bad">{refund.failure_reason || "The provider rejected the transfer."}</span>
      }
      footer={
        <>
          {phone ? (
            <a href={`tel:${phone}`} className={buttonVariants({ intent: "ghost", size: "desktop", className: "flex-1 sm:flex-none" })}>
              Call buyer
            </a>
          ) : null}
          <Button
            size="desktop"
            loading={pending}
            disabled={choice === "manual" && !manualValid}
            onClick={submit}
            className="flex-1 sm:flex-none"
          >
            {primary}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error ? <Callout tone="error">{error}</Callout> : null}

        <dl className="flex flex-col gap-2 rounded-card border border-border-card px-4 py-3 text-body">
          <Row label="Buyer" value={`${name} · ${buyer?.orderCode ?? refund.order_code}`} />
          <Row label="Amount" value={`₵ ${formatWhole(refund.amount)}`} mono />
          <Row label="Attempts" value={`${refund.attempts ?? 0}${lastAttempt}`} mono />
          {phone ? <Row label="Phone" value={formatNational(phone)} mono /> : null}
        </dl>

        <div className="flex flex-col gap-2">
          <span className="font-semibold text-body-lg text-ink">Resolve</span>
          <RadioCards
            label="Resolve"
            value={choice}
            onValueChange={setChoice}
            options={[
              {
                value: "link",
                title: "Ask buyer for a new payout number",
                hint: "Sends a secure link - they update it in the app",
                disabled: !customerId,
              },
              { value: "manual", title: "Enter a number manually", hint: "Requires a support note and Owner approval" },
              { value: "credit", title: "Convert to store credit", hint: "Buyer must accept in-app" },
            ]}
          />
        </div>

        {choice === "manual" ? (
          <div className="flex flex-col gap-3">
            <Field quiet label="New Mobile Money number">
              {(f) => (
                <Input {...f} inputMode="tel" value={number} onChange={(e) => setNumber(e.target.value)} placeholder="055 123 4567" />
              )}
            </Field>
            <Field quiet label="Support note" hint="Who confirmed the number and how. Logged for the audit trail.">
              {(f) => (
                <Textarea {...f} value={note} onChange={(e) => setNote(e.target.value)} className="min-h-16" placeholder="e.g. Buyer confirmed by phone call" />
              )}
            </Field>
          </div>
        ) : null}
      </div>
    </Dialog>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-secondary-text">{label}</dt>
      <dd className={`truncate text-right text-ink ${mono ? "font-mono" : "font-semibold"}`}>{value}</dd>
    </div>
  );
}
