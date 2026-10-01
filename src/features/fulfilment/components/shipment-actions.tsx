"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Dialog, Field, Textarea } from "@/components/ui";

import { flagException } from "../actions";
import { SHIPMENT_STAGES, stagesAfter } from "../format";
import type { Shipment, ShipmentStage } from "../types";
import { AdvanceStageDialog } from "./advance-stage-dialog";
import { BookLastMileDialog } from "./book-last-mile-dialog";

export function ShipmentActions({
  shipment,
  canEdit,
  detail,
}: {
  shipment: {
    id: string;
    code?: string;
    current_stage?: ShipmentStage;
    exception_flag?: boolean;
    order_count?: number;
    /** Warehouse the batch sits at (API gap: `warehouse_location`); falls back to the route destination. */
    location?: string | null;
  };
  canEdit: boolean;
  /** The full shipment - lines for the short-ship check, events for the preview. */
  detail?: Shipment;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  const nextStages = stagesAfter(shipment.current_stage, SHIPMENT_STAGES);
  const [stageOpen, setStageOpen] = useState(false);

  const [excOpen, setExcOpen] = useState(false);
  const [excNote, setExcNote] = useState("");

  const [lmOpen, setLmOpen] = useState(false);

  // Master orders' "Book last mile" deep-links here with ?action=last-mile.
  useEffect(() => {
    if (params.get("action") === "last-mile" && canEdit) {
      setLmOpen(true);
      router.replace(pathname, { scroll: false });
    }
  }, [params, pathname, router, canEdit]);

  const [error, setError] = useState<string | null>(null);

  function run(fn: () => Promise<{ ok: boolean; error?: { detail: string } }>, done: () => void, msg: string) {
    setError(null);
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) {
        setError(res.error?.detail ?? "Something went wrong.");
        return;
      }
      done();
      toast.success(msg);
      router.refresh();
    });
  }

  if (!canEdit) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {nextStages.length > 0 && detail ? (
        <Button size="desktop" onClick={() => setStageOpen(true)}>
          Advance stage
        </Button>
      ) : null}
      <Button intent="ghost" size="desktop" onClick={() => setExcOpen(true)}>
        {shipment.exception_flag ? "Clear exception" : "Flag exception"}
      </Button>
      <Button intent="ghost" size="desktop" onClick={() => setLmOpen(true)}>
        Book last-mile
      </Button>

      {detail ? (
        <AdvanceStageDialog
          open={stageOpen}
          onClose={() => setStageOpen(false)}
          shipment={detail}
          product={detail.lines[0]?.campaign_title ?? "order"}
        />
      ) : null}

      <Dialog
        open={excOpen}
        onClose={() => setExcOpen(false)}
        title={shipment.exception_flag ? "Clear exception" : "Flag exception"}
        footer={
          <>
            <Button intent="ghost" onClick={() => setExcOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button
              loading={pending}
              onClick={() =>
                run(
                  () => flagException(shipment.id, !shipment.exception_flag, excNote.trim()),
                  () => setExcOpen(false),
                  shipment.exception_flag ? "Exception cleared" : "Exception flagged",
                )
              }
            >
              {shipment.exception_flag ? "Clear" : "Flag"}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          {error ? <Callout tone="error">{error}</Callout> : null}
          <Field label="Note (optional)">
            {(f) => <Textarea {...f} value={excNote} onChange={(e) => setExcNote(e.target.value)} className="min-h-16" placeholder="e.g. Held at customs" />}
          </Field>
        </div>
      </Dialog>

      <BookLastMileDialog
        open={lmOpen}
        onClose={() => setLmOpen(false)}
        shipmentId={shipment.id}
        shipmentCode={shipment.code ?? ""}
        orderCount={shipment.order_count ?? 0}
        location={shipment.location}
      />
    </div>
  );
}
