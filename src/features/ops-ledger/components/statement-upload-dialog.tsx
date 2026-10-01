"use client";

import { format } from "date-fns";
import { FileUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, DatePicker, Dialog, Field, Select } from "@/components/ui";

import { runReconciliation } from "../actions";
import { parseStatement, type ParsedStatement } from "../statement";
import { RECON_PROVIDERS } from "../types";

/**
 * Upload a provider statement (CSV) and reconcile it against the ledger.
 * Parsed in the browser; the lines go to POST finance/reconciliations/.
 * Lands on the new run.
 */
export function StatementUploadDialog({
  open,
  onClose,
  defaultProvider = "mtn_momo",
  defaultDate,
}: {
  open: boolean;
  onClose: () => void;
  defaultProvider?: string;
  defaultDate?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [provider, setProvider] = useState(defaultProvider);
  const [date, setDate] = useState(defaultDate ?? format(new Date(), "yyyy-MM-dd"));
  const [fileName, setFileName] = useState("");
  const [parsed, setParsed] = useState<ParsedStatement | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setError(null);
      setParsed(null);
      setFileName("");
      setProvider(defaultProvider);
      setDate(defaultDate ?? format(new Date(), "yyyy-MM-dd"));
    }
  }, [open, defaultProvider, defaultDate]);

  async function onFile(file: File | undefined) {
    setError(null);
    if (!file) return;
    setFileName(file.name);
    const result = parseStatement(await file.text());
    setParsed(result);
    if (result.lines.length === 0) setError("No lines with a reference and an amount were found in that file.");
  }

  function run() {
    if (!parsed || parsed.lines.length === 0) return;
    setError(null);
    startTransition(async () => {
      const res = await runReconciliation(date, parsed.lines, provider);
      if (!res.ok) {
        setError(res.error.detail);
        return;
      }
      toast.success(`${res.data.matched} of ${res.data.statement_lines} lines matched`);
      onClose();
      router.push(res.data.id ? `/ops/ledger/reconciliations/${res.data.id}` : "/ops/ledger/reconciliations");
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onClose={pending ? () => undefined : onClose}
      size="md"
      hideClose
      title="Upload a provider statement"
      description="Each statement line is matched against payments and payouts in the ledger."
      footer={
        <>
          <Button intent="ghost" size="desktop" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button size="desktop" loading={pending} disabled={!parsed || parsed.lines.length === 0 || !date} onClick={run}>
            Reconcile {parsed?.lines.length ? `${parsed.lines.length} lines` : ""}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error ? <Callout tone="error">{error}</Callout> : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field quiet label="Provider">
            {(f) => (
              <Select {...f} value={provider} onChange={(e) => setProvider(e.target.value)}>
                {RECON_PROVIDERS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field quiet label="Statement date">
            {(f) => <DatePicker {...f} mode="date" value={date} onChange={(e) => setDate(e.target.value)} />}
          </Field>
        </div>
        <label className="flex cursor-pointer flex-col items-center gap-1.5 rounded-box border border-border border-dashed px-4 py-6 text-center hover:bg-table-head focus-within:border-accent">
          <FileUp className="size-5 text-secondary-text" aria-hidden />
          <span className="font-medium text-body text-ink">{fileName || "Choose the statement CSV"}</span>
          <span className="text-caption text-secondary-text">Columns: reference, amount, and phone if the export has it</span>
          <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
        {parsed && parsed.lines.length > 0 ? (
          <p className="text-body text-secondary-text">
            {parsed.lines.length} lines ready
            {parsed.skipped.length > 0 ? ` · ${parsed.skipped.length} rows skipped (${parsed.skipped.slice(0, 3).map((s) => `row ${s.row}: ${s.reason}`).join(", ")})` : ""}.
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}
