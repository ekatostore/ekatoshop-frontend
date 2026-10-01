"use client";

import { FileUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Dialog } from "@/components/ui";

import { importTracking } from "../actions";
import { parseTracking, type TrackingRow } from "../tracking-csv";

/** Import tracking CSV - bulk stage updates from a forwarder's export. */
export function ImportTrackingDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [fileName, setFileName] = useState("");
  const [parsed, setParsed] = useState<{ rows: TrackingRow[]; errors: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setParsed(null);
      setFileName("");
      setError(null);
    }
  }, [open]);

  function apply() {
    if (!parsed?.rows.length) return;
    setError(null);
    startTransition(async () => {
      const res = await importTracking(parsed.rows);
      if (!res.ok) {
        setError(res.error.detail);
        return;
      }
      if (res.data.failed.length) {
        toast.warning(`${res.data.applied} updated, ${res.data.failed.length} skipped: ${res.data.failed[0]?.code} - ${res.data.failed[0]?.detail}`);
      } else {
        toast.success(`${res.data.applied} shipments updated`);
      }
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
      title="Import tracking CSV"
      description="Moves each shipment to the stage in the file and notifies its buyers. Stages only move forward."
      footer={
        <>
          <Button intent="ghost" size="desktop" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button size="desktop" loading={pending} disabled={!parsed?.rows.length} onClick={apply}>
            Apply {parsed?.rows.length ? `${parsed.rows.length} updates` : ""}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {error ? <Callout tone="error">{error}</Callout> : null}
        <label className="flex cursor-pointer flex-col items-center gap-1.5 rounded-box border border-border border-dashed px-4 py-6 text-center hover:bg-table-head focus-within:border-accent">
          <FileUp className="size-5 text-secondary-text" aria-hidden />
          <span className="font-medium text-body text-ink">{fileName || "Choose a CSV"}</span>
          <span className="font-mono text-caption text-secondary-text">code, stage, date, eta, note</span>
          <input
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setFileName(file.name);
              setParsed(parseTracking(await file.text()));
            }}
          />
        </label>
        {parsed ? (
          <p className="text-body text-secondary-text">
            {parsed.rows.length} updates ready
            {parsed.errors.length ? ` · ${parsed.errors.length} rows skipped (${parsed.errors.slice(0, 2).join("; ")})` : ""}.
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}
