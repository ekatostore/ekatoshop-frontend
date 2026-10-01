import { format, parseISO } from "date-fns";
import Link from "next/link";

import { MobileRow, MobileRows, Pill } from "@/components/ui";
import { cn } from "@/lib/cn";

import { SHIPMENT_NOW_LABEL, SHIPMENT_STAGES, SHIPMENT_STEP_LABEL, shipmentPill } from "../format";
import type { Shipment, ShipmentStage } from "../types";
import { BatchAdvanceBar } from "./shipment-board-controls";

const HEAD = "type-table-head whitespace-nowrap px-3 py-2.5 text-left";
const ORDER = SHIPMENT_STAGES.map((s) => s.value);
const d = (iso: string) => format(parseISO(iso), "d MMM");

type StepState = "done" | "current" | "todo";

function stepSub(shipment: Shipment, stage: ShipmentStage, state: StepState): string {
  const events = shipment.events.filter((e) => e.to_stage === stage);
  const event = events[events.length - 1];
  const nextIdx = ORDER.indexOf(stage) + 1;
  const nextEvent = shipment.events.find((e) => ORDER.indexOf(e.to_stage as ShipmentStage) === nextIdx);
  if (stage === "delivered") {
    const done = shipment.delivered_order_count ?? (state === "done" ? shipment.order_count : 0) ?? 0;
    return `${done} / ${shipment.order_count ?? 0} orders`;
  }
  if (state === "todo") {
    const est = shipment.events.map((e) => e.new_eta).filter(Boolean).pop();
    return stage === "out_for_delivery" && est ? `est. ${est}` : stage === "warehouse" && shipment.eta ? `est. by ${d(shipment.eta)}` : "-";
  }
  if (!event) return state === "current" ? "in progress" : "done";
  if (state === "current" && event.note) return `${event.note}`.slice(0, 32);
  if (stage === "dispatched" && shipment.route_origin) return `${d(event.stage_date)} · ${shipment.route_origin}`;
  if (state === "done" && nextEvent) return `${d(event.stage_date)}–${d(nextEvent.stage_date)}`;
  return d(event.stage_date);
}

const BAR: Record<StepState, string> = { done: "bg-signal-good", current: "bg-accent", todo: "bg-border" };
const TEXT: Record<StepState, string> = { done: "text-signal-good", current: "text-accent", todo: "text-muted" };

/** The six-stage progress for one batch - horizontal from `md`, a vertical list on phones. */
function Stepper({ shipment }: { shipment: Shipment }) {
  const current = shipment.current_stage ? ORDER.indexOf(shipment.current_stage) : -1;
  const ctx = { mode: shipment.mode, dest: shipment.route_destination ?? "", warehouse: shipment.warehouse_location ?? "" };
  return (
    <ol className="flex flex-col gap-2.5 md:grid md:grid-cols-6 md:gap-1">
      {SHIPMENT_STAGES.map((s, i) => {
        const state: StepState = i < current || (i === current && s.value === "delivered") ? "done" : i === current ? "current" : "todo";
        return (
          <li key={s.value} className="flex items-start gap-3 md:flex-col md:gap-2" aria-current={state === "current" ? "step" : undefined}>
            <span aria-hidden className={cn("mt-1 h-8 w-1 shrink-0 rounded-full md:mt-0 md:h-1.5 md:w-full", BAR[state])} />
            <span className="flex min-w-0 flex-col">
              <span className={cn("truncate font-semibold text-caption", state === "done" ? "text-ink" : TEXT[state])}>
                {SHIPMENT_STEP_LABEL[s.value](ctx)}
              </span>
              <span className={cn("truncate font-mono text-caption", state === "current" ? "text-accent" : "text-secondary-text")}>
                {stepSub(shipment, s.value, state)}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function campaignPo(s: Shipment): string {
  const first = s.lines[0];
  if (!first) return "-";
  const more = s.lines.length > 1 ? ` +${s.lines.length - 1}` : "";
  return [first.campaign_title, first.po_code].filter(Boolean).join(" / ") + more;
}

function route(s: Shipment): string {
  const r = `${s.route_origin || "-"} → ${s.route_destination || "-"}`;
  return s.mode === "air" ? `${r} (air)` : r;
}

function etaCell(s: Shipment): { text: string; tone: "ink" | "bad" | "muted" } {
  if (s.exception_flag) return { text: "delayed", tone: "bad" };
  if (s.current_stage === "delivered") {
    const pending = s.order_count != null && s.delivered_order_count != null ? s.order_count - s.delivered_order_count : null;
    return pending ? { text: `${pending} pending`, tone: "muted" } : { text: "done", tone: "muted" };
  }
  if (!s.eta) return { text: "-", tone: "muted" };
  const late = new Date(`${s.eta}T23:59:59`).getTime() < Date.now();
  return { text: late ? `past ${d(s.eta)}` : d(s.eta), tone: late ? "bad" : "ink" };
}
const ETA_TONE = { ink: "text-secondary-text", bad: "text-signal-bad", muted: "text-muted" } as const;

/** The featured batch card (wireframe 20, top). */
export function FeaturedShipment({
  shipment,
  supplier,
  product,
  canEdit,
}: {
  shipment: Shipment;
  supplier: string | null;
  product: string;
  canEdit: boolean;
}) {
  const title = [shipment.code, shipment.lines[0]?.campaign_title, shipment.units != null ? `${shipment.units} units` : null, shipment.order_count != null ? `${shipment.order_count} customer orders` : null]
    .filter(Boolean)
    .join(" · ");
  const path = [supplier, shipment.route_destination, shipment.warehouse_location ? `${shipment.warehouse_location} warehouse` : "warehouse", "last mile"]
    .filter(Boolean)
    .join(" → ");
  const pill = shipment.exception_flag
    ? { label: shipmentPill(shipment).label, tone: "bad" as const }
    : { label: shipment.current_stage ? SHIPMENT_NOW_LABEL[shipment.current_stage] : "Not started", tone: shipment.current_stage === "delivered" ? ("good" as const) : ("info" as const) };

  return (
    <section className="flex flex-col gap-4 rounded-card border border-border-card bg-surface p-4 sm:p-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="font-bold text-title-lg text-ink">
            <Link href={`/ops/fulfillment/shipments/${shipment.id}`} className="hover:underline">
              {title}
            </Link>
          </h2>
          <p className="font-mono text-caption text-secondary-text">{path}</p>
        </div>
        <Pill tone={pill.tone} className="self-start rounded-input-sm px-2 font-semibold">
          {pill.label}
        </Pill>
      </div>
      <Stepper shipment={shipment} />
      {canEdit ? <BatchAdvanceBar shipment={shipment} product={product} /> : null}
    </section>
  );
}

/** The shipments table (wireframe 20, bottom). Selecting a row features it. */
export function ShipmentsTable({
  shipments,
  focusId,
  hrefFor,
}: {
  shipments: Shipment[];
  focusId: string | null;
  hrefFor: (id: string) => string;
}) {
  if (shipments.length === 0) {
    return (
      <p className="rounded-card border border-border-card bg-surface px-5 py-8 text-center text-body text-secondary-text">
        No shipments yet. Create one from a purchase order once the supplier ships.
      </p>
    );
  }
  return (
    <>
      <div className="hidden overflow-hidden rounded-card border border-border-card bg-surface md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-body">
            <thead className="border-border-hairline border-b bg-table-head">
              <tr>
                <th className={cn(HEAD, "pl-4")}>Shipment</th>
                <th className={HEAD}>Campaign / PO</th>
                <th className={HEAD}>Route</th>
                <th className={HEAD}>Units</th>
                <th className={HEAD}>Stage</th>
                <th className={cn(HEAD, "pr-4")}>ETA</th>
              </tr>
            </thead>
            <tbody>
              {shipments.map((s) => {
                const pill = shipmentPill(s);
                const eta = etaCell(s);
                const on = s.id === focusId;
                return (
                  <tr key={s.id} className={cn("border-border-hairline border-b last:border-0", on ? "bg-accent/5" : "hover:bg-table-head")} aria-selected={on}>
                    <td className="py-3 pr-3 pl-4 font-mono">
                      <Link href={hrefFor(s.id)} scroll={false} className="text-secondary-text hover:text-accent hover:underline">
                        {s.code}
                      </Link>
                    </td>
                    <td className="px-3 py-3 text-ink">{campaignPo(s)}</td>
                    <td className="px-3 py-3 text-ink">{route(s)}</td>
                    <td className="px-3 py-3 font-mono text-ink">{s.units ?? "-"}</td>
                    <td className="px-3 py-3">
                      <Pill tone={pill.tone} className="whitespace-nowrap rounded-input-sm px-1.5 font-semibold">
                        {pill.label}
                      </Pill>
                    </td>
                    <td className={cn("whitespace-nowrap py-3 pr-4 pl-3 font-mono", ETA_TONE[eta.tone])}>{eta.text}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <MobileRows>
        {shipments.map((s) => {
          const pill = shipmentPill(s);
          const eta = etaCell(s);
          return (
            <MobileRow
              key={s.id}
              href={hrefFor(s.id)}
              selected={s.id === focusId}
              title={`${s.code} · ${campaignPo(s)}`}
              trailing={s.units != null ? `${s.units}u` : undefined}
              meta={
                <>
                  {route(s)} · <span className={cn("font-mono", ETA_TONE[eta.tone])}>{eta.text}</span>
                </>
              }
              status={
                <Pill tone={pill.tone} className="rounded-input-sm px-1.5 font-semibold">
                  {pill.label}
                </Pill>
              }
            />
          );
        })}
      </MobileRows>
    </>
  );
}
