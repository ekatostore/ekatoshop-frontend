"use client";

import { Download, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { Callout, Card, CardBody, CardHeader, EmptyState, Pill, Spinner, Table, TableScroll, TBody, Td, Th, THead, Tr } from "@/components/ui";
import { buttonVariants } from "@/components/ui/variants";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format/date";

import type { ExportJob } from "../types";

/**
 * CSV export links (GET streams through the BFF with the cookie) + catalog CSV
 * import (multipart to the BFF) + the export-job audit history.
 */
export function DataPanel({
  jobs,
  canExportCustomers,
  canImport,
}: {
  jobs: ExportJob[];
  canExportCustomers: boolean;
  canImport: boolean;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  async function importFile(file: File) {
    setError(null);
    setBusy(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/v1/platform/import/catalog/", { method: "POST", body: form });
      if (!res.ok) {
        setError("Import failed. Check the CSV headers: sku_code,title,category,landed_cost,warranty.");
        return;
      }
      const job = (await res.json()) as { created?: number; updated?: number };
      toast.success(`Imported - ${job.created ?? 0} new, ${job.updated ?? 0} updated`);
      startTransition(() => router.refresh());
    } catch {
      setError("Import failed. Please try again.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardHeader title="Export" />
        <CardBody className="flex flex-wrap gap-2">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- CSV download (BFF route), not a page navigation */}
          <a href="/api/v1/platform/export/orders/" className={buttonVariants({ intent: "ghost", size: "desktop" })}>
            <Download className="size-4" /> Orders CSV
          </a>
          {canExportCustomers ? (
            // eslint-disable-next-line @next/next/no-html-link-for-pages -- CSV download (BFF route), not a page navigation
            <a href="/api/v1/platform/export/customers/" className={buttonVariants({ intent: "ghost", size: "desktop" })}>
              <Download className="size-4" /> Customers CSV (PII)
            </a>
          ) : null}
        </CardBody>
      </Card>

      {canImport ? (
        <Card>
          <CardHeader title="Import catalog" />
          <CardBody className="flex flex-col gap-2">
            {error ? <Callout tone="error">{error}</Callout> : null}
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={busy}
              className={cn("flex items-center justify-center gap-2 rounded-box border border-border border-dashed px-4 py-3 text-body text-secondary-text hover:border-muted hover:text-ink disabled:opacity-60")}
            >
              {busy ? <Spinner className="size-4" /> : <Upload className="size-4" />}
              {busy ? "Importing…" : "Upload catalog CSV"}
            </button>
            <input ref={inputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void importFile(f); }} />
            <p className="text-caption text-muted">Upserts by SKU. Headers: sku_code, title, category, landed_cost, warranty.</p>
          </CardBody>
        </Card>
      ) : null}

      <Card>
        <CardHeader title="Export history" />
        {jobs.length === 0 ? (
          <CardBody><EmptyState title="No exports yet" description="PII exports are logged here for compliance." /></CardBody>
        ) : (
          <TableScroll>
            <Table>
              <THead><Tr><Th>Type</Th><Th className="text-right">Rows</Th><Th>PII</Th><Th className="text-right">When</Th></Tr></THead>
              <TBody>
                {jobs.map((job) => (
                  <Tr key={job.id}>
                    <Td className="capitalize text-ink">{job.type}</Td>
                    <Td className="text-right tabular-nums">{job.row_count ?? "-"}</Td>
                    <Td>{job.includes_pii ? <Pill tone="warn">PII</Pill> : "-"}</Td>
                    <Td className="text-right whitespace-nowrap text-secondary-text">{formatDateTime(job.created_at)}</Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </TableScroll>
        )}
      </Card>
    </div>
  );
}
