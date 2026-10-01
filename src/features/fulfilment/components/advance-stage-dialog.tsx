"use client";

import { format } from "date-fns";
import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, DatePicker, Dialog, Field, Input, Pill, Select } from "@/components/ui";
import { cn } from "@/lib/cn";

import { advanceShipmentStage, receiveLine } from "../actions";
import { SHIPMENT_STAGES, SHIPMENT_STEP_LABEL, stagesAfter } from "../format";
import type { Shipment, ShipmentStage } from "../types";

/** What buyers are told at each stage. Per-stage templates are a backend gap; this is the preview copy. */
function buyerMessage(stage: ShipmentStage, product: string, ctx: { dest: string; warehouse: string; eta: string }): string {
  const eta = ctx.eta ? ` Delivery ${ctx.eta}.` : "";
  switch (stage) {
    case "in_transit":
      return `Your ${product} has left the supplier and is on its way to Ghana.${eta}`;
    case "customs":
      return `Your ${product} has arrived in ${ctx.dest || "Ghana"} and is clearing customs.${eta}`;
    case "warehouse":
      return `Your ${product} has landed in Accra and is at our ${ctx.warehouse || "Accra"} warehouse.${eta}`;
    case "out_for_delivery":
      return `Your ${product} is out for delivery today.`;
    case "delivered":
      return `Your ${product} has been delivered. Thanks for buying together!`;
    default:
      return `Your ${product} has been dispatched by the supplier.${eta}`;
  }
}

/**
 * Advance a shipment batch (wireframe 19/20). Every order on the shipment
 * moves stage together and is notified (POST shipments/{id}/advance-stage/).
 * On arrival at the warehouse the units received are checked against each PO
 * line first (POST shipment-lines/{id}/receive/) - the short-ship check.
 */
export function AdvanceStageDialog({
  open,
  onClose,
  shipment,
  initialStage,
  product,
}: {
  open: boolean;
  onClose: () => void;
  shipment: Shipment;
  initialStage?: ShipmentStage;
  /** Buyer-facing product name, e.g. "towel set". */
  product: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const next = stagesAfter(shipment.current_stage, SHIPMENT_STAGES);
  const [toStage, setToStage] = useState<ShipmentStage | "">(initialStage ?? next[0]?.value ?? "");
  const [date, setDate] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [eta, setEta] = useState("");
  const [received, setReceived] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setToStage(initialStage ?? next[0]?.value ?? "");
    setDate(format(new Date(), "yyyy-MM-dd"));
    setEta("");
    setReceived(Object.fromEntries(shipment.lines.map((l) => [l.id, String(l.units_received ?? l.units)])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialStage, shipment.id]);

  const ctx = {
    mode: shipment.mode,
    dest: shipment.route_destination ?? "",
    warehouse: shipment.warehouse_location ?? "",
  };
  const fromLabel = shipment.current_stage ? SHIPMENT_STEP_LABEL[shipment.current_stage](ctx) : "Not started";
  const toLabel = toStage ? SHIPMENT_STEP_LABEL[toStage](ctx) : "";
  const orders = shipment.order_count ?? 0;
  const checkUnits = toStage === "warehouse";

  const lineChecks = useMemo(
    () =>
      shipment.lines.map((line) => {
        const n = Number.parseInt(received[line.id] ?? "", 10);
        const valid = Number.isInteger(n) && n >= 0;
        const diff = valid ? n - line.units : 0;
        return { line, n, valid, diff };
      }),
    [shipment.lines, received],
  );
  const unitsValid = !checkUnits || lineChecks.every((c) => c.valid);

  function submit() {
    if (!toStage) return;
    setError(null);
    startTransition(async () => {
      if (checkUnits) {
        for (const c of lineChecks) {
          if (c.line.units_received === c.n) continue;
          const res = await receiveLine(c.line.id, c.n, "");
          if (!res.ok) {
            setError(`${c.line.po_code ?? "Line"}: ${res.error.detail}`);
            return;
          }
        }
      }
      const res = await advanceShipmentStage(shipment.id, toStage, date || null, eta.trim(), "", shipment.warehouse_location ?? "");
      if (!res.ok) {
        setError(res.error.fieldErrors?.stage?.[0] ?? res.error.detail);
        return;
      }
      toast.success(`${shipment.code} moved to ${toLabel} · ${orders} buyers notified`);
      onClose();
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onClose={pending ? () => undefined : onClose}
      size="lg"
      hideClose
      title={`Advance ${shipment.code} to ${toLabel || "…"}`}
      description={`${shipment.units ?? "-"} units · ${orders} customer orders move stage together.`}
      footer={
        <>
          <Button intent="ghost" size="desktop" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button intent="success" size="desktop" loading={pending} disabled={!toStage || !unitsValid} onClick={submit}>
            Advance &amp; notify {orders}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error ? <Callout tone="error">{error}</Callout> : null}

        <div className="flex flex-wrap items-center gap-2">
          <Pill tone="info" className="rounded-input-sm px-2 font-semibold">
            {fromLabel}
          </Pill>
          <ArrowRight className="size-4 text-secondary-text" aria-hidden />
          {next.length > 1 ? (
            <div className="w-full sm:w-56">
              <Select aria-label="Move to" value={toStage} onChange={(e) => setToStage(e.target.value as ShipmentStage)}>
                {next.map((s) => (
                  <option key={s.value} value={s.value}>
                    {SHIPMENT_STEP_LABEL[s.value](ctx)}
                  </option>
                ))}
              </Select>
            </div>
          ) : (
            <Pill tone="good" className="rounded-input-sm px-2 font-semibold">
              {toLabel}
            </Pill>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field quiet label="Stage date">
            {(f) => <DatePicker {...f} mode="date" value={date} onChange={(e) => setDate(e.target.value)} className="font-mono" />}
          </Field>
          <Field quiet label="New delivery ETA">
            {(f) => <Input {...f} value={eta} onChange={(e) => setEta(e.target.value)} placeholder="e.g. 20–22 Sep" className="font-mono" />}
          </Field>
        </div>

        {checkUnits ? (
          <div className="flex flex-col gap-2">
            <span className="font-medium text-label text-secondary-text">Units received (short-ship check)</span>
            {lineChecks.map(({ line, valid, diff }) => (
              <div key={line.id} className="flex flex-wrap items-center gap-3">
                <input
                  aria-label={`Units received for ${line.po_code ?? "this line"}`}
                  inputMode="numeric"
                  value={received[line.id] ?? ""}
                  onChange={(e) => setReceived((r) => ({ ...r, [line.id]: e.target.value.replace(/\D/g, "") }))}
                  className="h-input-mobile w-28 rounded-input-sm border border-border bg-surface px-3 font-mono text-body-lg text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 lg:h-input-desktop"
                />
                <span className={cn("text-body", !valid ? "text-signal-bad" : diff === 0 ? "text-signal-good" : "text-signal-urgent")}>
                  {!valid
                    ? "Enter a number"
                    : diff === 0
                      ? `matches ${line.po_code ?? "the PO"} · no discrepancy`
                      : `${diff < 0 ? "short" : "over"} by ${Math.abs(diff)} vs ${line.po_code ?? "the PO"} (${line.units})`}
                </span>
              </div>
            ))}
          </div>
        ) : null}

        {toStage ? (
          <div className="rounded-box bg-table-head px-4 py-3">
            <p className="font-semibold text-body text-ink">Buyers will receive</p>
            <p className="text-body text-secondary-text">
              &ldquo;{buyerMessage(toStage, product, { ...ctx, eta: eta.trim() })}&rdquo; - push, {orders} recipient{orders === 1 ? "" : "s"}
            </p>
          </div>
        ) : null}
      </div>
    </Dialog>
  );
}
