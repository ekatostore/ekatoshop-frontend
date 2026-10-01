"use client";

import { FileUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Dialog, Pill, Select } from "@/components/ui";
import { cn } from "@/lib/cn";

import { analyse, buildImportCsv, guessMapping, type ImportTarget, type NamedRef, parseCsv, type ParsedCsv, TARGETS } from "../import-wizard";

type Step = 1 | 2 | 3;
const TARGET_TONE: Partial<Record<ImportTarget, string>> = { ignore: "bg-callout-warn text-callout-warn-fg" };

/** Every SKU already in the catalog (up to 400), so the preview can say "update". */
async function loadExistingSkus(): Promise<Set<string>> {
  const skus = new Set<string>();
  for (let page = 1; page <= 16; page += 1) {
    const res = await fetch(`/api/v1/catalog/products/?page=${page}`, { headers: { accept: "application/json" } });
    if (!res.ok) break;
    const data = (await res.json()) as { results?: { sku_code: string }[]; next?: string | null };
    for (const p of data.results ?? []) skus.add(p.sku_code.toUpperCase());
    if (!data.next) break;
  }
  return skus;
}

/**
 * Bulk import wizard (wireframe 39): 1 · choose file, 2 · map columns,
 * 3 · preview & import. Existing SKUs are updated, not duplicated; rows with
 * no category import as Uncategorised.
 */
export function BulkImportButton({ categories, suppliers }: { categories: NamedRef[]; suppliers: NamedRef[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>(1);
  const [file, setFile] = useState<File | null>(null);
  const [csv, setCsv] = useState<ParsedCsv | null>(null);
  const [mapping, setMapping] = useState<ImportTarget[]>([]);
  const [existing, setExisting] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setFile(null);
    setCsv(null);
    setError(null);
    loadExistingSkus().then(setExisting).catch(() => undefined);
  }, [open]);

  const result = useMemo(() => (csv ? analyse(csv, mapping, existing, categories, suppliers) : null), [csv, mapping, existing, categories, suppliers]);
  const mapped = new Set(mapping.filter((m) => m !== "ignore"));
  const canPreview = mapped.has("sku") && mapped.has("title");

  async function pick(f: File | undefined) {
    if (!f) return;
    setError(null);
    const parsed = parseCsv(await f.text());
    if (parsed.headers.length === 0 || parsed.rows.length === 0) {
      setError("That file has no rows under a header line.");
      return;
    }
    setFile(f);
    setCsv(parsed);
    setMapping(guessMapping(parsed.headers));
    setStep(2);
  }

  function runImport() {
    if (!result || !file) return;
    setError(null);
    startTransition(async () => {
      const form = new FormData();
      form.append("file", new Blob([buildImportCsv(result.rows)], { type: "text/csv" }), file.name.replace(/\.[^.]+$/, "") + "-mapped.csv");
      const res = await fetch("/api/v1/platform/import/catalog/", { method: "POST", body: form });
      const json = (await res.json().catch(() => ({}))) as { created?: number; updated?: number; errors?: unknown; detail?: string };
      if (!res.ok) {
        setError(json.detail ?? `Import failed (${res.status}).`);
        return;
      }
      const errs = Array.isArray(json.errors) ? json.errors.length : 0;
      toast.success(`Imported: ${json.created ?? 0} new, ${json.updated ?? 0} updated${errs ? `, ${errs} rejected` : ""}`);
      setOpen(false);
      router.refresh();
    });
  }

  const title = step === 1 ? "choose a file" : step === 2 ? "map columns" : "preview";
  const footer =
    step === 1 ? (
      <Button intent="ghost" size="desktop" onClick={() => setOpen(false)}>
        Cancel
      </Button>
    ) : step === 2 ? (
      <>
        <Button intent="ghost" size="desktop" onClick={() => setStep(1)}>
          Back
        </Button>
        <Button size="desktop" disabled={!canPreview} onClick={() => setStep(3)}>
          Preview {csv?.rows.length ?? 0} rows
        </Button>
      </>
    ) : (
      <>
        <Button intent="ghost" size="desktop" disabled={pending} onClick={() => setStep(2)}>
          Back
        </Button>
        <Button size="desktop" loading={pending} disabled={!result || result.creates + result.updates === 0} onClick={runImport}>
          Import {(result?.creates ?? 0) + (result?.updates ?? 0)} products
        </Button>
      </>
    );

  return (
    <>
      <Button intent="ghost" size="desktop" className="flex-1 sm:flex-none" onClick={() => setOpen(true)}>
        Bulk import
      </Button>
      <Dialog open={open} onClose={pending ? () => undefined : () => setOpen(false)} size="xl" hideClose title={`Bulk import - step ${step} of 3: ${title}`} footer={footer}>
        <div className="flex flex-col gap-4">
          <div className="-mt-1 grid grid-cols-3 gap-1.5" aria-hidden>
            {[1, 2, 3].map((n) => (
              <span key={n} className={cn("h-1 rounded-full", n < step ? "bg-signal-good" : n === step ? "bg-accent" : "bg-border")} />
            ))}
          </div>
          {error ? <Callout tone="error">{error}</Callout> : null}

          {step === 1 ? (
            <label className="flex cursor-pointer flex-col items-center gap-1.5 rounded-box border border-border border-dashed px-4 py-10 text-center hover:bg-table-head focus-within:border-accent">
              <FileUp className="size-6 text-secondary-text" aria-hidden />
              <span className="font-semibold text-body-lg text-ink">Choose a supplier catalog CSV</span>
              <span className="text-caption text-secondary-text">Any column names - you map them in the next step.</span>
              <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
            </label>
          ) : null}

          {step >= 2 && csv && file ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-box bg-table-head px-3.5 py-2.5">
              <span className="text-body">
                <span className="font-mono font-semibold text-ink">{file.name}</span>{" "}
                <span className="text-secondary-text">
                  {csv.rows.length} rows · {csv.headers.length} columns
                </span>
              </span>
              <label className="cursor-pointer font-semibold text-accent text-body hover:underline">
                Replace file
                <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
              </label>
            </div>
          ) : null}

          {step === 2 && csv ? (
            <>
              <div className="overflow-x-auto rounded-card border border-border-card">
                <table className="w-full min-w-[480px] border-collapse text-body">
                  <thead className="border-border-hairline border-b bg-table-head">
                    <tr>
                      <th className="type-table-head px-3.5 py-2.5 text-left">CSV column</th>
                      <th className="type-table-head px-3 py-2.5 text-left">Maps to</th>
                      <th className="type-table-head px-3.5 py-2.5 text-left">Sample</th>
                    </tr>
                  </thead>
                  <tbody>
                    {csv.headers.map((h, i) => (
                      <tr key={`${h}-${i}`} className="border-border-hairline border-b last:border-0">
                        <td className="px-3.5 py-2.5 font-mono text-secondary-text">{h || `column ${i + 1}`}</td>
                        <td className="px-3 py-2">
                          <Select
                            variant="filter"
                            aria-label={`${h} maps to`}
                            value={mapping[i] ?? "ignore"}
                            onChange={(e) => {
                              const v = e.target.value as ImportTarget;
                              setMapping((m) => m.map((x, j) => (j === i ? v : v !== "ignore" && x === v ? "ignore" : x)));
                            }}
                            className={cn("h-auto rounded-input border-0 px-2 py-1 font-semibold text-body lg:h-auto", TARGET_TONE[mapping[i] ?? "ignore"] ?? "bg-accent/10 text-accent")}
                          >
                            {TARGETS.map((t) => (
                              <option key={t.value} value={t.value}>
                                {t.label}
                              </option>
                            ))}
                          </Select>
                        </td>
                        <td className="max-w-[200px] truncate px-3.5 py-2.5 font-mono text-secondary-text">{csv.rows[0]?.[i] ?? ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!canPreview ? <Callout tone="warn">Map one column to SKU and one to Product name to continue.</Callout> : null}
              {result && canPreview && (result.updates > 0 || result.uncategorised > 0) ? (
                <div className="flex items-start gap-2 rounded-box border border-callout-warn-border bg-callout-warn px-3.5 py-2.5 text-body text-callout-warn-fg">
                  <span aria-hidden>!</span>
                  <p>
                    {result.updates > 0 ? `${result.updates} row${result.updates === 1 ? " has a SKU that already exists" : "s have SKUs that already exist"} - they’ll be updated, not duplicated. ` : ""}
                    {result.uncategorised > 0 ? `${result.uncategorised} row${result.uncategorised === 1 ? " has" : "s have"} no category and will import as Uncategorised.` : ""}
                  </p>
                </div>
              ) : null}
            </>
          ) : null}

          {step === 3 && result ? (
            <>
              <p className="text-body text-secondary-text">
                <strong className="text-ink">{result.creates}</strong> new · <strong className="text-ink">{result.updates}</strong> updates ·{" "}
                <strong className={result.errors ? "text-signal-bad" : "text-ink"}>{result.errors}</strong> skipped
              </p>
              <div className="max-h-80 overflow-auto rounded-card border border-border-card">
                <table className="w-full min-w-[480px] border-collapse text-body">
                  <thead className="sticky top-0 border-border-hairline border-b bg-table-head">
                    <tr>
                      <th className="type-table-head px-3 py-2 text-left">Row</th>
                      <th className="type-table-head px-3 py-2 text-left">SKU</th>
                      <th className="type-table-head px-3 py-2 text-left">Product</th>
                      <th className="type-table-head px-3 py-2 text-left">Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.rows.slice(0, 200).map((r) => (
                      <tr key={r.line} className="border-border-hairline border-b last:border-0">
                        <td className="px-3 py-2 font-mono text-muted">{r.line}</td>
                        <td className="px-3 py-2 font-mono text-ink">{r.sku || "-"}</td>
                        <td className="max-w-[220px] truncate px-3 py-2 text-ink">{r.title || "-"}</td>
                        <td className="px-3 py-2">
                          {r.action === "error" ? (
                            <span className="text-caption text-signal-bad">{r.error}</span>
                          ) : (
                            <Pill tone={r.action === "update" ? "info" : "good"} className="rounded-input-sm px-1.5 font-semibold">
                              {r.action === "update" ? "Update" : "New"}
                              {r.uncategorised ? " · uncategorised" : ""}
                            </Pill>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : null}
        </div>
      </Dialog>
    </>
  );
}
