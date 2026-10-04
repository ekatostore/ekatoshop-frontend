"use client";

import { Minus, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { LinkArrow } from "@/components/ui/link-arrow";
import { Button, Callout, Field, Input, RadioCards, Select } from "@/components/ui";
import { formatPesewasWhole } from "@/lib/format/money";

import { createOrderForCustomer, type StaffPayment } from "../actions";
import { campaignOption, type OrderableCampaign, paymentMethods, quote, type StaffPaymentMethod } from "../place-order";

type Method = StaffPaymentMethod;

/**
 * Place order for a customer (wireframe 31) - WhatsApp and walk-in buyers.
 * Payment already collected (MoMo reference or cash) holds the money like a
 * checkout payment; "Send payment link" leaves the order unconfirmed.
 */
export function PlaceOrderForm({
  customer,
  campaigns,
  staffName,
  delivery,
  canRecordPayment,
}: {
  customer: { id: string; name: string };
  /** Money permission (Owner/Finance): may record MoMo or cash already collected. */
  canRecordPayment: boolean;
  campaigns: OrderableCampaign[];
  staffName: string;
  delivery: { label: string; fee: string | null; addressId: string | null };
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [campaignId, setCampaignId] = useState(campaigns[0]?.id ?? "");
  const [qty, setQty] = useState(1);
  const methods = paymentMethods(canRecordPayment);
  const [method, setMethod] = useState<Method>(methods.initial);
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string | null>(null);

  const campaign = campaigns.find((c) => c.id === campaignId) ?? null;
  const q = campaign ? quote(campaign, qty, delivery.fee) : null;
  const refOk = method !== "momo" || reference.trim().length >= 6;
  const ready = Boolean(campaign && q && q.unit > 0 && refOk);

  function submit() {
    if (!campaign || !ready) return;
    setError(null);
    const payment: StaffPayment =
      method === "momo" ? { method, reference: reference.trim().toUpperCase() } : method === "cash" ? { method, received_by: staffName } : { method };
    startTransition(async () => {
      const res = await createOrderForCustomer(customer.id, {
        campaign: campaign.id,
        quantity: q?.lines ? Math.min(qty, q.max) : qty,
        payment,
        address: delivery.addressId,
      });
      if (!res.ok) {
        setError(res.error.fieldErrors?.reference?.[0] ?? res.error.detail);
        return;
      }
      toast.success(`${res.data.code || "Order"} created for ${customer.name}`);
      router.push(`/ops/orders/${res.data.id}`);
    });
  }

  const row = "flex items-center justify-between gap-3 text-body";

  return (
    <section className="overflow-hidden rounded-card border border-border-card bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-3 border-border-hairline border-b px-4 py-4 sm:px-6">
        <div className="min-w-0">
          <p className="text-caption text-secondary-text">
            <Link href={`/ops/customers/${customer.id}`} className="hover:text-ink hover:underline">
              <LinkArrow back />{customer.name}
            </Link>
          </p>
          <h1 className="font-bold text-heading text-ink">Place order for {customer.name}</h1>
          <p className="text-body text-secondary-text">For WhatsApp and walk-in buyers</p>
        </div>
        <Button size="desktop" loading={pending} disabled={!ready} onClick={submit} className="w-full sm:w-auto">
          {method === "payment_link" ? "Create & send link" : "Create order"}
        </Button>
      </header>

      <div className="flex flex-col gap-4 bg-background-desktop p-3 sm:p-6">
        {error ? <Callout tone="error">{error}</Callout> : null}

        <section className="flex flex-col gap-3 rounded-card border border-border-card bg-surface p-4 sm:p-5">
          {campaigns.length === 0 ? (
            <p className="text-body text-secondary-text">No campaign is live right now, so there’s nothing to order into.</p>
          ) : (
            <Field quiet label="Campaign">
              {(f) => (
                <Select {...f} value={campaignId} onChange={(e) => setCampaignId(e.target.value)}>
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {campaignOption(c)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <span className="font-medium text-label text-secondary-text" id="qty-label">
                Quantity
              </span>
              <div className="flex h-input-mobile items-center rounded-input-sm border border-border bg-surface lg:h-input-desktop" role="group" aria-labelledby="qty-label">
                <input
                  aria-label="Quantity"
                  inputMode="numeric"
                  value={qty}
                  onChange={(e) => setQty(Math.max(1, Number.parseInt(e.target.value.replace(/\D/g, ""), 10) || 1))}
                  className="min-w-0 flex-1 bg-transparent px-3 font-mono text-body-lg text-ink outline-none"
                />
                <button type="button" aria-label="One fewer" disabled={qty <= 1} onClick={() => setQty((n) => Math.max(1, n - 1))} className="grid h-full w-9 place-items-center text-secondary-text hover:text-ink disabled:opacity-30">
                  <Minus className="size-3.5" />
                </button>
                <button type="button" aria-label="One more" disabled={Boolean(q && qty >= q.max)} onClick={() => setQty((n) => n + 1)} className="grid h-full w-9 place-items-center text-secondary-text hover:text-ink disabled:opacity-30">
                  <Plus className="size-3.5" />
                </button>
              </div>
              {q && qty > q.max ? <span className="text-caption text-danger">Limit is {q.max} per buyer.</span> : null}
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="font-medium text-label text-secondary-text">Tier applied</span>
              <span className="flex h-input-mobile items-center rounded-input-sm bg-table-head px-3 font-mono text-body text-secondary-text lg:h-input-desktop">
                {q?.tierIndex ? `Tier ${q.tierIndex} · locked on payment` : "-"}
              </span>
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-3 rounded-card border border-border-card bg-surface p-4 sm:p-5">
          <h2 className="font-bold text-body-lg text-ink">Payment already collected</h2>
          <RadioCards
            label="Payment"
            value={method}
            onValueChange={setMethod}
            options={[
              {
                value: "momo",
                title: "MoMo received - enter reference",
                hint: methods.allowed.includes("momo") ? undefined : "Owner or Finance only",
                disabled: !methods.allowed.includes("momo"),
              },
              {
                value: "cash",
                title: `Cash at shop - ${staffName}`,
                hint: methods.allowed.includes("cash") ? undefined : "Owner or Finance only",
                disabled: !methods.allowed.includes("cash"),
              },
              { value: "payment_link", title: "Send payment link instead", hint: "Order stays unconfirmed until paid" },
            ]}
          />
          {!canRecordPayment ? (
            <p className="text-caption text-secondary-text">
              Recording money already collected writes to the ledger, so it needs the Owner or Finance role. Send a payment link, or ask Finance to record it.
            </p>
          ) : null}
          {method === "momo" ? (
            <Field quiet label="MoMo reference" hint="From the payment SMS, e.g. MM-8846-9XR. Checked against the statement at reconciliation.">
              {(f) => <Input {...f} value={reference} onChange={(e) => setReference(e.target.value)} className="font-mono uppercase" placeholder="MM-" />}
            </Field>
          ) : null}
        </section>

        {q && campaign ? (
          <section className="flex flex-col gap-2.5 rounded-card border border-border-card bg-surface p-4 sm:p-5">
            <div className={row}>
              <span className="text-secondary-text">
                {Math.min(qty, q.max)} × {formatPesewasWhole(q.unit)}
              </span>
              <span className="font-mono text-ink">{formatPesewasWhole(q.unit * Math.min(qty, q.max))}</span>
            </div>
            <div className={row}>
              <span className="text-secondary-text">Delivery - {delivery.label}</span>
              <span className="font-mono text-ink">{delivery.fee ? formatPesewasWhole(q.delivery) : "at dispatch"}</span>
            </div>
            <div className={`${row} border-border-hairline border-t pt-2.5`}>
              <span className="font-bold text-ink">{method === "payment_link" ? "Total to pay" : "Total held"}</span>
              <span className="font-bold font-mono text-title-lg text-ink">₵ {formatPesewasWhole(q.unit * Math.min(qty, q.max) + q.delivery)}</span>
            </div>
          </section>
        ) : null}
      </div>
    </section>
  );
}
