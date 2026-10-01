"use client";

import { Info } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Dialog } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatPesewasWhole, toPesewas } from "@/lib/format/money";

import { changeOrderQuantity } from "../actions";

const cedis = (pesewas: number) => `₵ ${formatPesewasWhole(pesewas)}`;

export interface EditQuantityProps {
  open: boolean;
  onClose: () => void;
  orderId: string;
  code: string;
  campaignCode: string;
  quantity: number;
  unitPrice: string;
  deliveryFee: string | undefined;
  /** "Tier 2" - the locked tier. */
  tierName: string;
  /** Band capacity for the locked tier, from the campaign's tiers; null when open-ended. */
  tierCapacity: { left: number; size: number } | null;
  perBuyerCap: number | null;
}

/**
 * Change the quantity on an order while its campaign is still open. The tier
 * price is locked, so the difference is unit price × change: more units send
 * the buyer a payment link (and only count towards MOQ once paid); fewer
 * queue a refund. Proposed endpoint: POST orders/{id}/change-quantity/.
 */
export function EditQuantityDialog({
  open,
  onClose,
  orderId,
  code,
  campaignCode,
  quantity,
  unitPrice,
  deliveryFee,
  tierName,
  tierCapacity,
  perBuyerCap,
}: EditQuantityProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [value, setValue] = useState(String(quantity + 1));
  const [key, setKey] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setValue(String(quantity + 1));
      setKey(crypto.randomUUID());
      setError(null);
    }
  }, [open, quantity]);

  const next = Number.parseInt(value, 10);
  const valid = Number.isInteger(next) && next >= 1;
  const delta = valid ? next - quantity : 0;
  const unit = toPesewas(unitPrice);
  const newTotal = valid ? unit * next + toPesewas(deliveryFee) : null;
  const difference = Math.abs(delta) * unit;
  const overCap = valid && perBuyerCap !== null && next > perBuyerCap;
  const overTier = tierCapacity !== null && delta > tierCapacity.left;
  const increase = delta > 0;
  const unitsWord = Math.abs(delta) === 1 ? "unit is" : "units are";

  function submit() {
    if (!valid || delta === 0 || overCap) return;
    setError(null);
    startTransition(async () => {
      const res = await changeOrderQuantity(orderId, next, key);
      if (!res.ok) {
        setError(res.error.fieldErrors?.quantity?.[0] ?? res.error.detail);
        return;
      }
      toast.success(increase ? "Payment link sent to the buyer" : `Quantity reduced; refund ${res.data.refund_code ?? "queued"}`);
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
      title={`Edit quantity - ${code}`}
      description={`Campaign #${campaignCode} is still open, so quantity can change. The tier price is already locked and does not move.`}
      footer={
        <>
          <Button intent="ghost" size="desktop" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button size="desktop" loading={pending} disabled={!valid || delta === 0 || overCap} onClick={submit}>
            {delta < 0 ? "Reduce & queue refund" : "Send payment link"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error ? <Callout tone="error">{error}</Callout> : null}

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <span className="font-medium text-label text-secondary-text">Current quantity</span>
            <div className="flex h-input-mobile items-center rounded-input-sm border border-border bg-surface px-3 font-mono text-body-lg text-ink lg:h-input-desktop">
              {quantity} {quantity === 1 ? "unit" : "units"}
            </div>
          </div>
          <label className="flex flex-col gap-1.5">
            <span className="font-medium text-label text-secondary-text">New quantity</span>
            <span className="flex h-input-mobile items-center gap-1.5 rounded-input-sm border border-border bg-surface px-3 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15 lg:h-input-desktop">
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={perBuyerCap ?? undefined}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                aria-invalid={overCap || !valid || undefined}
                className="w-[4ch] min-w-0 bg-transparent font-mono text-body-lg text-ink outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
              />
              <span className="font-mono text-body-lg text-ink">{next === 1 ? "unit" : "units"}</span>
            </span>
          </label>
        </div>

        <div className="rounded-card border border-border-card px-5 py-4">
          <h3 className="mb-2 font-bold text-title text-ink">What changes</h3>
          <dl className="text-body">
            <Row label={`Unit price (${tierName}, locked)`} value={cedis(unit)} />
            <Row label="New order total" value={newTotal === null ? "-" : cedis(newTotal)} strong />
            <Row
              label={increase ? "Extra to collect now" : delta < 0 ? "To refund" : "Difference"}
              value={delta === 0 ? "-" : cedis(difference)}
              valueClass={increase ? "text-signal-good" : undefined}
            />
            {tierCapacity ? (
              <Row label="Units left at this tier" value={`${tierCapacity.left} of ${tierCapacity.size}`} />
            ) : null}
          </dl>
        </div>

        {overCap ? (
          <Callout tone="error">This campaign allows at most {perBuyerCap} units per buyer.</Callout>
        ) : overTier ? (
          <Callout tone="warn">
            Only {tierCapacity?.left} units are left at {tierName}. The backend decides whether the extra units keep the
            locked price.
          </Callout>
        ) : null}

        {delta !== 0 && valid ? (
          <div className="flex gap-2.5 rounded-box border border-callout-info-border bg-callout-info px-3.5 py-3 text-body text-callout-info-fg">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p>
              {increase
                ? `The buyer gets a payment link for the difference. The extra ${unitsWord} only counted towards MOQ once that link is paid.`
                : `The difference goes back to the buyer through the refund queue, and ${Math.abs(delta)} ${Math.abs(delta) === 1 ? "unit comes" : "units come"} off the campaign total.`}
            </p>
          </div>
        ) : null}
      </div>
    </Dialog>
  );
}

function Row({
  label,
  value,
  strong,
  valueClass,
}: {
  label: string;
  value: string;
  strong?: boolean;
  valueClass?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-border-hairline border-b py-2 last:border-0">
      <dt className="text-secondary-text">{label}</dt>
      <dd className={cn("font-mono text-ink", strong && "font-semibold", valueClass)}>{value}</dd>
    </div>
  );
}
