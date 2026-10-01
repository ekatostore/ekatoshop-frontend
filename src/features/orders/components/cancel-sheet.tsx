"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { ghs } from "@/features/shop/campaign-math";
import { Sheet } from "@/features/shop/components/sheet";
import { cn } from "@/lib/cn";

import { cancelOrder } from "../actions";

export interface CancelFacts {
  orderId: string;
  code: string;
  amount: number;
  /** "MoMo" / "your card" - refunds go back to the paying method (D5). */
  destination: string;
  /** Part of the refund that goes back to wallet credit (credit used on the order). */
  toCredit?: number;
  refundDays: { min: number; max: number };
  moqTarget: number | null;
  tier: { name: string; price: number; unitsToNext: number | null } | null;
}

/** Chips match the API's CancelReasonEnum. */
const REASONS = [
  { value: "taking_too_long", label: "Taking too long" },
  { value: "cheaper", label: "Found it cheaper" },
  { value: "need_money", label: "Need the money" },
  { value: "changed_mind", label: "Changed my mind" },
] as const;

export function CancelSheet({ facts, open, onClose }: { facts: CancelFacts | null; open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [reason, setReason] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!facts) return null;
  const days = facts.refundDays.min === facts.refundDays.max ? `${facts.refundDays.max}` : `${facts.refundDays.min}–${facts.refundDays.max}`;

  function confirm() {
    if (!facts) return;
    setError(null);
    start(async () => {
      const r = await cancelOrder(facts.orderId, reason ?? "");
      if (!r.ok) {
        setError(r.error.code === "cancel_closed" ? "The group just reached its target, so the supplier order is going out and this order can’t be cancelled now." : r.error.detail);
        return;
      }
      onClose();
      router.push(`/orders/${facts.orderId}`);
      router.refresh();
    });
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Cancel this pre-order?"
      subtitle={`You can cancel free while the campaign is still short of its target.${facts.moqTarget ? ` Once ${facts.moqTarget} units are committed the supplier order goes out and cancellation closes.` : ""}`}
      footer={
        <div className="grid grid-cols-2 gap-2.5">
          <button type="button" onClick={onClose} className="h-12 rounded-btn border border-border bg-surface font-bold text-body-lg text-ink">
            Keep my order
          </button>
          <button type="button" onClick={confirm} disabled={pending} className="h-12 rounded-btn bg-signal-bad font-bold text-body-lg text-on-solid transition-transform active:scale-[0.98] disabled:opacity-60">
            {pending ? "Cancelling…" : "Cancel & refund"}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-3 pb-2">
        <dl className="flex flex-col gap-1.5 rounded-box bg-table-head px-4 py-3 text-body">
          <div className="flex justify-between"><dt className="text-secondary-text">Order</dt><dd className="font-mono font-semibold text-ink">{facts.code}</dd></div>
          <div className="flex justify-between"><dt className="text-secondary-text">Refund to you</dt><dd className="font-bold font-mono text-ink">{ghs(facts.amount).replace("GHS ", "₵ ")}</dd></div>
          {facts.toCredit && facts.toCredit > 0 ? (
            <>
              <div className="flex justify-between"><dt className="text-secondary-text">Back to your credit, now</dt><dd className="font-mono text-ink">{ghs(facts.toCredit).replace("GHS ", "₵ ")}</dd></div>
              {facts.amount - facts.toCredit > 0 ? <div className="flex justify-between"><dt className="text-secondary-text">Back to {facts.destination}, {days} working days</dt><dd className="font-mono text-ink">{ghs(facts.amount - facts.toCredit).replace("GHS ", "₵ ")}</dd></div> : null}
            </>
          ) : (
            <div className="flex justify-between"><dt className="text-secondary-text">Back to {facts.destination} within</dt><dd className="font-semibold text-ink">{days} working days</dd></div>
          )}
        </dl>
        {facts.tier ? (
          <p className="rounded-card border border-callout-warn-border bg-callout-warn px-4 py-3 text-body text-callout-warn-fg">
            Your {facts.tier.name} price of ₵{facts.tier.price.toLocaleString("en-GH")} is released. If you rejoin later you’ll pay whatever tier is current - right now that’s still {facts.tier.name}
            {facts.tier.unitsToNext ? `, but ${facts.tier.unitsToNext} more unit${facts.tier.unitsToNext === 1 ? "" : "s"} moves it.` : "."}
          </p>
        ) : null}
        <fieldset>
          <legend className="mb-2 font-medium text-caption text-secondary-text">Why are you cancelling? (optional)</legend>
          <div className="flex flex-wrap gap-2">
            {REASONS.map((r) => (
              <button
                key={r.value}
                type="button"
                aria-pressed={reason === r.value}
                onClick={() => setReason(reason === r.value ? null : r.value)}
                className={cn("h-9 rounded-full border px-3.5 font-semibold text-body transition-colors", reason === r.value ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface text-ink hover:bg-background-modal")}
              >
                {r.label}
              </button>
            ))}
          </div>
        </fieldset>
        {error ? <p role="alert" className="text-body text-danger">{error}</p> : null}
      </div>
    </Sheet>
  );
}
