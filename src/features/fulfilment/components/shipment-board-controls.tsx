"use client";

import { useState } from "react";

import { Button, Select } from "@/components/ui";

import { SHIPMENT_STAGES, SHIPMENT_STEP_LABEL, stagesAfter } from "../format";
import type { Shipment, ShipmentStage } from "../types";
import { AdvanceStageDialog } from "./advance-stage-dialog";
import { ImportTrackingDialog } from "./import-tracking-dialog";

/** "Import tracking CSV" · "Advance stage for batch" (the featured batch). */
export function ShipmentsHeaderActions({
  featured,
  product,
  canEdit,
}: {
  featured: Shipment | null;
  product: string;
  canEdit: boolean;
}) {
  const [importOpen, setImportOpen] = useState(false);
  const [advanceOpen, setAdvanceOpen] = useState(false);
  if (!canEdit) return null;
  const canAdvance = featured !== null && stagesAfter(featured.current_stage, SHIPMENT_STAGES).length > 0;
  return (
    <>
      <Button intent="ghost" size="desktop" className="flex-1 sm:flex-none" onClick={() => setImportOpen(true)}>
        Import tracking CSV
      </Button>
      <Button size="desktop" className="flex-1 sm:flex-none" disabled={!canAdvance} onClick={() => setAdvanceOpen(true)}>
        Advance stage for batch
      </Button>
      <ImportTrackingDialog open={importOpen} onClose={() => setImportOpen(false)} />
      {featured ? (
        <AdvanceStageDialog open={advanceOpen} onClose={() => setAdvanceOpen(false)} shipment={featured} product={product} />
      ) : null}
    </>
  );
}

/** "Advance this batch to [stage ▾] - notifies N customers · Apply to N orders". */
export function BatchAdvanceBar({ shipment, product }: { shipment: Shipment; product: string }) {
  const next = stagesAfter(shipment.current_stage, SHIPMENT_STAGES);
  const [stage, setStage] = useState<ShipmentStage | "">(next[0]?.value ?? "");
  const [open, setOpen] = useState(false);
  const orders = shipment.order_count ?? 0;
  const ctx = { mode: shipment.mode, dest: shipment.route_destination ?? "", warehouse: shipment.warehouse_location ?? "" };

  if (next.length === 0) return null;
  return (
    <div className="flex flex-col gap-3 rounded-box bg-table-head px-4 py-3 sm:flex-row sm:items-center">
      <div className="flex flex-1 flex-wrap items-center gap-x-3 gap-y-2">
        <span className="font-semibold text-body text-ink">Advance this batch to</span>
        <div className="w-full sm:w-52">
          <Select aria-label="Advance this batch to" value={stage} onChange={(e) => setStage(e.target.value as ShipmentStage)}>
            {next.map((s) => (
              <option key={s.value} value={s.value}>
                {SHIPMENT_STEP_LABEL[s.value](ctx)}
              </option>
            ))}
          </Select>
        </div>
        <span className="text-body text-secondary-text">- notifies {orders} customers</span>
      </div>
      <Button intent="success" size="desktop" disabled={!stage} onClick={() => setOpen(true)} className="w-full sm:w-auto">
        Apply to {orders} orders
      </Button>
      {stage ? (
        <AdvanceStageDialog open={open} onClose={() => setOpen(false)} shipment={shipment} initialStage={stage} product={product} />
      ) : null}
    </div>
  );
}
