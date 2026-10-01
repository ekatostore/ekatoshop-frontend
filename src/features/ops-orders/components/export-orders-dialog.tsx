"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Dialog, InfoNote, OptionGrid } from "@/components/ui";
import { rawJson } from "@/lib/api/raw";

type Format = "csv" | "xlsx" | "pdf";
const COLUMNS = [
  { key: "order", label: "Order, campaign, quantity, value" },
  { key: "status", label: "Status & stage dates" },
  { key: "payment", label: "Payment method & reference" },
  { key: "customer_pii", label: "Customer phone & address", pii: true },
] as const;
/** Above this, the export runs as a background job and is emailed. */
const DIRECT_LIMIT = 2000;
const count = new Intl.NumberFormat("en-GH");

/**
 * Export orders (wireframe 39). Small exports download straight away
 * (GET platform/export/orders/ with the current filters, format and columns);
 * large ones are queued (proposed POST platform/export-jobs/) and emailed.
 * Customer PII is opt-in, needs orders_customers:edit, and is logged.
 */
export function ExportOrdersButton({ rows, filterQuery, canPii }: { rows: number; filterQuery: string; canPii: boolean }) {
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<Format>("csv");
  const [cols, setCols] = useState<string[]>(["order", "status", "payment"]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run() {
    setError(null);
    const params = new URLSearchParams(filterQuery);
    params.set("format", format);
    params.set("columns", cols.join(","));
    if (rows <= DIRECT_LIMIT) {
      window.location.assign(`/api/v1/platform/export/orders/?${params.toString()}`);
      setOpen(false);
      return;
    }
    startTransition(async () => {
      try {
        await rawJson("/api/v1/platform/export-jobs/", {
          method: "POST",
          body: JSON.stringify({ type: "orders", format, columns: cols, filters: Object.fromEntries(new URLSearchParams(filterQuery)) }),
        });
        toast.success("Export started - we’ll email you the file when it’s ready.");
        setOpen(false);
      } catch (e) {
        setError(e instanceof Error && e.message.startsWith("404") ? "Large exports need the export-jobs endpoint, which isn’t live yet. Narrow the filters to export directly." : "The export couldn’t start. Try again.");
      }
    });
  }

  return (
    <>
      <Button intent="ghost" size="desktop" onClick={() => setOpen(true)}>
        Export
      </Button>
      <Dialog
        open={open}
        onClose={pending ? () => undefined : () => setOpen(false)}
        size="md"
        hideClose
        title="Export orders"
        description={`${count.format(rows)} row${rows === 1 ? "" : "s"} match your current filters`}
        footer={
          <>
            <Button intent="ghost" size="desktop" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button size="desktop" loading={pending} disabled={cols.length === 0 || rows === 0} onClick={run}>
              Export
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {error ? <Callout tone="error">{error}</Callout> : null}
          <div className="flex flex-col gap-1.5">
            <span className="font-medium text-label text-secondary-text">Format</span>
            <OptionGrid
              label="Format"
              value={format}
              onValueChange={setFormat}
              options={[
                { value: "csv", label: "CSV" },
                { value: "xlsx", label: "Excel" },
                { value: "pdf", label: "PDF" },
              ]}
            />
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 font-medium text-label text-secondary-text">Columns</legend>
            {COLUMNS.map((c) => {
              const locked = "pii" in c && c.pii && !canPii;
              return (
                <label key={c.key} className={`flex items-center gap-2.5 text-body ${locked ? "text-muted" : "text-ink"}`}>
                  <input
                    type="checkbox"
                    checked={cols.includes(c.key)}
                    disabled={locked}
                    onChange={(e) => setCols((list) => (e.target.checked ? [...list, c.key] : list.filter((x) => x !== c.key)))}
                    className="size-3.5 accent-accent"
                  />
                  {c.label}
                  {"pii" in c && c.pii ? <span className="text-signal-bad">(PII - logged)</span> : null}
                  {locked ? <span className="text-caption">· needs order edit rights</span> : null}
                </label>
              );
            })}
          </fieldset>
          <InfoNote>Large exports are emailed to you when ready.</InfoNote>
        </div>
      </Dialog>
    </>
  );
}
