"use client";

import { Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, DatePicker, Field, Input, Select } from "@/components/ui";
import { ResourcePicker } from "@/features/ops-campaigns/components/resource-picker";
import type { ResourceOption } from "@/features/ops-campaigns/types";
import { cn } from "@/lib/cn";
import { formatPesewasWhole, formatWhole } from "@/lib/format/money";

import { createManualPo } from "../actions";

interface Line {
  key: number;
  product: ResourceOption | null;
  units: string;
  cost: string;
}

const intOf = (v: string) => Number.parseInt(v.replace(/\D/g, ""), 10) || 0;
const numOf = (v: string) => Number(v.replace(/,/g, "")) || 0;

/**
 * New purchase order (wireframe 18) - restock or top-up POs outside the MOQ
 * release. Supplier → its products; CNY lines; the ₵ total uses the latest
 * BoG rate plus the buffer. "Issue PO" posts to the proposed create endpoint
 * and opens the PO document.
 */
export function ManualPoForm({
  campaigns,
  fxRate,
}: {
  campaigns: { id: string; label: string; supplier: string }[];
  /** Effective CNY→GHS (BoG + buffer); null when the viewer can't read FX rates. */
  fxRate: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [supplier, setSupplier] = useState<ResourceOption | null>(null);
  const [campaign, setCampaign] = useState("");
  const [lines, setLines] = useState<Line[]>([{ key: 1, product: null, units: "", cost: "" }]);
  const [terms, setTerms] = useState("30% deposit / 70% on BL");
  const [shipBy, setShipBy] = useState("");
  const [error, setError] = useState<string | null>(null);

  const totalCny = lines.reduce((n, l) => n + intOf(l.units) * numOf(l.cost), 0);
  const totalGhs = fxRate ? Math.round(totalCny * Number(fxRate) * 100) : null;
  const ready = supplier && lines.every((l) => l.product && intOf(l.units) > 0 && numOf(l.cost) > 0);
  const matching = campaigns.filter((c) => !supplier || c.supplier === supplier.id);

  const update = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  function issue() {
    if (!supplier || !ready) return;
    setError(null);
    startTransition(async () => {
      const res = await createManualPo({
        supplier: supplier.id,
        campaign: campaign || null,
        lines: lines.map((l) => ({ product: l.product?.id ?? "", quantity: intOf(l.units), unit_cost_cny: numOf(l.cost).toFixed(2) })),
        payment_terms: terms.trim(),
        required_ship_date: shipBy || null,
      });
      if (!res.ok) {
        setError(res.error.detail);
        return;
      }
      toast.success(`${res.data.code || "PO"} issued`);
      router.push(`/ops/fulfillment/purchase-orders/${res.data.id}/document`);
    });
  }

  return (
    <section className="overflow-hidden rounded-card border border-border-card bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-3 border-border-hairline border-b px-4 py-4 sm:px-6">
        <h1 className="font-bold text-heading text-ink">New purchase order</h1>
        <Button size="desktop" loading={pending} disabled={!ready} onClick={issue} className="w-full sm:w-auto">
          Issue PO
        </Button>
      </header>

      <div className="flex flex-col gap-4 bg-background-desktop p-3 sm:p-6">
        {error ? <Callout tone="error">{error}</Callout> : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <Field quiet label="Supplier">
            {() => (
              <ResourcePicker
                endpoint="/api/v1/catalog/suppliers/"
                value={supplier?.id ?? ""}
                selectedLabel={supplier?.label}
                placeholder="Search suppliers…"
                mapOption={(raw) => ({
                  id: String(raw.id),
                  label: String(raw.company_name ?? raw.name ?? ""),
                  sublabel: raw.city ? String(raw.city) : undefined,
                  meta: { payment_terms: raw.payment_terms ? String(raw.payment_terms) : null },
                })}
                onSelect={(option) => {
                  setSupplier(option);
                  setLines([{ key: Date.now(), product: null, units: "", cost: "" }]);
                  const t = option?.meta?.payment_terms;
                  if (typeof t === "string" && t) setTerms(t);
                }}
              />
            )}
          </Field>
          <Field quiet label="Link to campaign (optional)">
            {(f) => (
              <Select {...f} value={campaign} onChange={(e) => setCampaign(e.target.value)}>
                <option value="">Restock - no campaign</option>
                {matching.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>

        <div className="rounded-card border border-border-card bg-surface">
          <div className="hidden grid-cols-[minmax(0,1fr)_80px_96px_96px_28px] gap-3 border-border-hairline border-b bg-table-head px-4 py-2.5 sm:grid">
            {["Product", "Units", "Cost ¥", "Total ¥", ""].map((h) => (
              <span key={h} className="type-table-head">
                {h}
              </span>
            ))}
          </div>
          {lines.map((line) => {
            const total = intOf(line.units) * numOf(line.cost);
            return (
              <div
                key={line.key}
                className="grid grid-cols-[1fr_1fr_28px] items-center gap-x-3 gap-y-2 border-border-hairline border-b px-4 py-3 sm:grid-cols-[minmax(0,1fr)_80px_96px_96px_28px]"
              >
                <div className="col-span-3 sm:col-span-1">
                  {supplier ? (
                    <ResourcePicker
                      endpoint={`/api/v1/catalog/products/?default_supplier=${supplier.id}`}
                      value={line.product?.id ?? ""}
                      selectedLabel={line.product?.label}
                      placeholder="Search this supplier's products…"
                      mapOption={(raw) => ({ id: String(raw.id), label: String(raw.title ?? ""), sublabel: raw.sku_code ? String(raw.sku_code) : undefined })}
                      onSelect={(option) => update(line.key, { product: option })}
                    />
                  ) : (
                    <span className="text-body text-muted">Pick a supplier first</span>
                  )}
                </div>
                <input
                  aria-label="Units"
                  inputMode="numeric"
                  placeholder="Units"
                  value={line.units}
                  onChange={(e) => update(line.key, { units: e.target.value.replace(/\D/g, "") })}
                  className="h-input-mobile rounded-input-sm border border-border bg-surface px-2.5 font-mono text-body text-ink outline-none focus:border-accent sm:h-9"
                />
                <input
                  aria-label="Unit cost in yuan"
                  inputMode="decimal"
                  placeholder="¥ each"
                  value={line.cost}
                  onChange={(e) => update(line.key, { cost: e.target.value.replace(/[^\d.,]/g, "") })}
                  className="h-input-mobile rounded-input-sm border border-border bg-surface px-2.5 font-mono text-body text-ink outline-none focus:border-accent sm:h-9"
                />
                <span className="hidden font-mono text-body text-ink sm:block">{total ? formatWhole(total) : "-"}</span>
                <button
                  type="button"
                  aria-label="Remove line"
                  disabled={lines.length === 1}
                  onClick={() => setLines((ls) => ls.filter((l) => l.key !== line.key))}
                  className="grid size-7 place-items-center rounded-full text-muted hover:bg-table-head hover:text-ink disabled:opacity-30"
                >
                  <X className="size-3.5" />
                </button>
                <span className="col-span-3 -mt-1 font-mono text-caption text-secondary-text sm:hidden">Total ¥ {total ? formatWhole(total) : "-"}</span>
              </div>
            );
          })}
          <button
            type="button"
            onClick={() => setLines((ls) => [...ls, { key: Date.now(), product: null, units: "", cost: "" }])}
            disabled={!supplier}
            className="inline-flex items-center gap-1 px-4 py-3 font-semibold text-accent text-body hover:underline disabled:text-muted disabled:no-underline"
          >
            <Plus className="size-3.5" /> Add line
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field quiet label="Payment terms">
            {(f) => <Input {...f} value={terms} onChange={(e) => setTerms(e.target.value)} />}
          </Field>
          <Field quiet label="Required ship date">
            {(f) => <DatePicker {...f} mode="date" value={shipBy} onChange={(e) => setShipBy(e.target.value)} className="font-mono" />}
          </Field>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-box bg-surface px-4 py-3.5">
          <span className="font-semibold text-body-lg text-ink">PO total (₵ at BoG + 2%)</span>
          <span className={cn("font-bold font-mono text-body-lg", totalGhs === null ? "text-muted" : "text-ink")}>
            {totalGhs === null ? `¥ ${formatWhole(totalCny)}` : `₵ ${formatPesewasWhole(totalGhs)}`}
          </span>
        </div>
        {fxRate === null ? (
          <p className="px-1 text-caption text-secondary-text">
            The cedi total needs the current FX rate, which your role can’t read yet. The PO is still issued in yuan.
          </p>
        ) : null}
      </div>
    </section>
  );
}
