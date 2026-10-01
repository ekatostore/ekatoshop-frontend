"use client";

import { format, parseISO } from "date-fns";
import { CheckCircle2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Checkbox, Dialog } from "@/components/ui";
import { shortCode } from "@/features/ops-campaigns/metrics";
import { cn } from "@/lib/cn";
import { formatPesewasWhole, formatWhole, toPesewas } from "@/lib/format/money";

import { issuePO } from "../actions";
import type { MoqCandidate } from "../moq";

const count = new Intl.NumberFormat("en-GH");
const cedi = (pesewas: number) => `₵ ${formatPesewasWhole(pesewas)}`;
const yuan = (fen: number) => `¥ ${formatPesewasWhole(fen)}`;

/**
 * Every figure the confirm dialog shows. From the proposed preview endpoint
 * when it answers; otherwise derived from the campaign in integer minor units
 * (the PO is issued at landed cost × committed units, per the API docs).
 */
function figures(row: MoqCandidate) {
  const { campaign, preview } = row;
  if (preview) {
    const line = preview.lines[0];
    return {
      lineLabel: line?.description ?? campaign.product_title ?? campaign.title,
      units: line?.units ?? campaign.committed_units,
      unitCost: line ? yuan(toPesewas(line.unit_cost_cny)) : "-",
      lineTotal: line ? yuan(toPesewas(line.amount_cny)) : "-",
      freight: preview.freight_duty_est_ghs ? cedi(toPesewas(preview.freight_duty_est_ghs)) : "-",
      poTotal: cedi(toPesewas(preview.po_total_ghs)),
      funds: cedi(toPesewas(preview.funds_to_release_ghs)),
      margin: `₵${formatWhole(preview.gross_margin_ghs)} (${preview.gross_margin_pct}%)`,
      poCode: preview.next_po_code,
    };
  }
  const units = campaign.committed_units;
  const cny = toPesewas(campaign.landed_cost_cny);
  const ghs = toPesewas(campaign.landed_cost_ghs);
  const poTotal = ghs * units;
  const funds = toPesewas(campaign.held_ghs);
  const margin = funds - poTotal;
  const pct = funds > 0 ? ((margin / funds) * 100).toFixed(1) : null;
  return {
    lineLabel: campaign.product_title || campaign.title,
    units,
    unitCost: cny ? yuan(cny) : "-",
    lineTotal: cny ? yuan(cny * units) : "-",
    freight: "In landed cost",
    poTotal: ghs ? cedi(poTotal) : "-",
    funds: cedi(funds),
    margin: ghs && pct !== null ? `₵${formatPesewasWhole(margin)} (${pct}%)` : null,
    poCode: "",
  };
}

/** "MOQ actions · 2 ready to order" - one row per campaign, each opening the confirm dialog. */
export function MoqActions({ rows, canMoney }: { rows: MoqCandidate[]; canMoney: boolean }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const active = rows.find((r) => r.campaign.id === openId) ?? null;

  return (
    <section className="overflow-hidden rounded-card border border-border-card bg-surface">
      <header className="flex items-center gap-2.5 border-border-hairline border-b px-5 py-4">
        <h1 className="font-bold text-heading text-ink">MOQ actions</h1>
        <span className="rounded-input-sm bg-pill-good px-1.5 py-0.5 font-semibold text-caption text-pill-good-fg">
          {rows.length} ready to order
        </span>
      </header>
      <div className="flex flex-col gap-3 bg-background-desktop p-4 sm:p-5">
        {rows.length === 0 ? (
          <p className="rounded-card border border-border-card bg-surface px-5 py-8 text-center text-body text-secondary-text">
            No campaign is waiting on a purchase order. Campaigns land here the moment they reach MOQ.
          </p>
        ) : (
          rows.map((row) => {
            const { campaign } = row;
            const image = campaign.images[0]?.url;
            return (
              <article
                key={campaign.id}
                className="flex flex-wrap items-center gap-4 rounded-card border border-border-card bg-surface px-4 py-3.5"
              >
                {image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={image} alt="" className="size-10 shrink-0 rounded-input-sm object-cover" />
                ) : (
                  <span className="size-10 shrink-0 rounded-input-sm bg-hatch" aria-hidden />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-body-lg text-ink">
                    {campaign.product_title || campaign.title} · #{shortCode(campaign.code)}
                  </p>
                  <p className="font-mono text-caption text-secondary-text">
                    {campaign.committed_units} / {campaign.moq_target} units · ₵{formatWhole(campaign.held_ghs)} held
                  </p>
                </div>
                <Button
                  intent="success"
                  size="desktop"
                  disabled={!canMoney}
                  title={canMoney ? undefined : "Only Owner or Finance can release customer funds."}
                  onClick={() => setOpenId(campaign.id)}
                >
                  Confirm &amp; generate PO
                </Button>
              </article>
            );
          })
        )}
      </div>
      {active ? <ConfirmMoqDialog row={active} onClose={() => setOpenId(null)} /> : null}
    </section>
  );
}

/**
 * Confirm MOQ and order from supplier (wireframe 16). Releases every held,
 * awaiting-MOQ order to revenue, issues one PO at landed cost and moves the
 * orders to "Ordered from supplier". Money movement - Owner/Finance only.
 * POST fulfillment/purchase-orders/issue/.
 */
function ConfirmMoqDialog({ row, onClose }: { row: MoqCandidate; onClose: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [notify, setNotify] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { campaign, supplier, ordersCount } = row;
  const f = figures(row);
  const stillLive = campaign.status === "live" || campaign.status === "closing";
  const closedLabel = stillLive
    ? `closes ${format(parseISO(campaign.deadline), "d MMM")}`
    : `closed ${format(parseISO(campaign.deadline), "d MMM")}`;

  function confirm() {
    setError(null);
    startTransition(async () => {
      // A live campaign at or over MOQ hasn't been moved to target_met by the
      // closing job yet; the API only issues early with allow_below_moq.
      const res = await issuePO(campaign.id, stillLive, notify);
      if (!res.ok) {
        setError(res.error.detail);
        return;
      }
      toast.success(`${res.data.code || "Purchase order"} issued · ${count.format(ordersCount)} orders moved to Ordered`);
      onClose();
      router.push(`/ops/fulfillment/purchase-orders/${res.data.id}`);
    });
  }

  return (
    <Dialog
      open
      onClose={pending ? () => undefined : onClose}
      size="lg"
      hideClose
      icon={<CheckCircle2 className="size-5 fill-signal-good text-surface" aria-hidden />}
      title="Confirm MOQ and order from supplier"
      description={
        <>
          This releases held customer funds, issues a purchase order to the supplier, and moves{" "}
          {count.format(ordersCount)} orders to <strong className="text-ink">Ordered from supplier</strong>.
          {notify ? " Customers get an SMS + push." : ""} This cannot be undone.
        </>
      }
      footer={
        <>
          <Button intent="ghost" size="desktop" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button intent="success" size="desktop" loading={pending} onClick={confirm}>
            Release funds &amp; issue {f.poCode || "PO"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3.5">
        {error ? <Callout tone="error">{error}</Callout> : null}
        {stillLive ? (
          <Callout tone="info">
            The campaign is still open until its deadline. Confirming closes it now at {campaign.committed_units} units.
          </Callout>
        ) : null}

        <div className="grid gap-2.5 sm:grid-cols-2">
          <InfoBox label="Campaign" title={campaign.product_title || campaign.title} meta={`#${shortCode(campaign.code)} · ${closedLabel}`} />
          <InfoBox label="Supplier" title={supplier.name} meta={supplier.terms ?? "Terms not set"} />
        </div>

        <div className="overflow-x-auto rounded-box border border-border-card">
          <table className="w-full min-w-[440px] border-collapse text-body">
            <thead className="bg-table-head">
              <tr className="border-border-hairline border-b">
                <th className="type-table-head px-3.5 py-2 text-left">Line</th>
                <th className="type-table-head px-3 py-2 text-left">Units</th>
                <th className="type-table-head px-3 py-2 text-left">Unit cost</th>
                <th className="type-table-head px-3.5 py-2 text-left">Total</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-border-hairline border-b">
                <td className="px-3.5 py-2.5 text-ink">{f.lineLabel}</td>
                <td className="px-3 py-2.5 font-mono text-ink">{f.units}</td>
                <td className="px-3 py-2.5 font-mono text-ink">{f.unitCost}</td>
                <td className="px-3.5 py-2.5 font-mono text-ink">{f.lineTotal}</td>
              </tr>
              <tr className="border-border-hairline border-b">
                <td className="px-3.5 py-2.5 text-secondary-text">Freight + duty (est.)</td>
                <td className="px-3 py-2.5 font-mono text-muted">-</td>
                <td className="px-3 py-2.5 font-mono text-muted">-</td>
                <td className={cn("px-3.5 py-2.5 font-mono", f.freight === "In landed cost" ? "text-secondary-text" : "text-ink")}>
                  {f.freight}
                </td>
              </tr>
              <tr className="bg-table-head">
                <td className="px-3.5 py-2.5 font-bold text-ink" colSpan={3}>
                  PO total
                </td>
                <td className="px-3.5 py-2.5 font-bold font-mono text-ink">{f.poTotal}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-box border border-callout-success-border bg-callout-success px-4 py-3">
          <div>
            <p className="font-semibold text-body text-callout-success-fg">Funds released to operations</p>
            <p className="text-caption text-callout-success-fg/80">
              {count.format(ordersCount)} orders{f.margin ? ` · gross margin ${f.margin}` : ""}
            </p>
          </div>
          <span className="font-bold font-mono text-display text-callout-success-fg">{f.funds}</span>
        </div>

        <Checkbox size="compact" checked={notify} onChange={(e) => setNotify(e.target.checked)}>
          Notify all {count.format(ordersCount)} buyers now via SMS + push (template:{" "}
          <span className="font-mono text-accent">moq_reached_v2</span>)
        </Checkbox>
      </div>
    </Dialog>
  );
}

function InfoBox({ label, title, meta }: { label: string; title: string; meta: string }) {
  return (
    <div className="rounded-box border border-border-card px-3.5 py-3">
      <p className="text-caption text-secondary-text">{label}</p>
      <p className="truncate font-bold text-body-lg text-ink">{title}</p>
      <p className="truncate font-mono text-caption text-secondary-text">{meta}</p>
    </div>
  );
}
