"use client";

import { format, parseISO } from "date-fns";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Dialog, Field, Input, KpiCard, KpiGrid, MobileRow, MobileRows, OptionGrid, Pill, Textarea } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatPesewasWhole, formatWhole, toPesewas } from "@/lib/format/money";
import { formatNational } from "@/lib/format/phone";
import type { PillTone } from "@/styles/tokens";

import { acceptReconMatches, resolveReconLine } from "../actions";
import { reconProviderLabel, type ReconciliationRun, type ReconLine } from "../types";
import { StatementUploadDialog } from "./statement-upload-dialog";

function resultPill(line: ReconLine): { label: string; tone: PillTone } {
  switch (line.result) {
    case "matched":
      return { label: "Matched", tone: "good" };
    case "provider_only":
      return { label: "Provider only", tone: "warn" };
    case "missing_at_provider":
      return { label: "Not at provider", tone: "bad" };
    case "amount_mismatch": {
      const diff = line.diff_amount ? Math.abs(toPesewas(line.diff_amount)) : 0;
      return { label: diff ? `Amount differs ₵${formatPesewasWhole(diff)}` : "Amount differs", tone: "warn" };
    }
    default:
      return { label: String(line.result).replace(/_/g, " "), tone: "neutral" };
  }
}

/** "KG-10472 · payment in" - the backend label when sent, else the matched reference. */
function ledgerLabel(line: ReconLine): { text: string; missing: boolean } {
  if (line.ledger_label) return { text: line.ledger_label, missing: false };
  if (line.result === "provider_only") return { text: "no ledger entry", missing: true };
  return { text: line.matched_ref || "-", missing: false };
}

type Action = { kind: "attach" | "review"; line: ReconLine } | null;
const ORDER = { amount_mismatch: 0, provider_only: 1, missing_at_provider: 2, matched: 3 } as Record<string, number>;

/**
 * Reconciliation of one provider statement (wireframe 24). Exceptions first:
 * provider-only lines can be attached to an order, amount mismatches reviewed,
 * and lines missing at the provider traced to the refund or payment.
 * "Accept N matches" confirms the matched lines (proposed endpoint).
 */
export function ReconciliationView({ run, canEdit }: { run: ReconciliationRun; canEdit: boolean }) {
  const router = useRouter();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [action, setAction] = useState<Action>(null);
  const [accepting, startAccept] = useTransition();
  const lines = useMemo(
    () => [...(run.lines ?? [])].sort((a, b) => (ORDER[a.result] ?? 9) - (ORDER[b.result] ?? 9)),
    [run.lines],
  );

  const counts = {
    total: run.statement_lines ?? lines.filter((l) => l.result !== "missing_at_provider").length,
    matched: lines.filter((l) => l.result === "matched").length,
    providerOnly: lines.filter((l) => l.result === "provider_only" || l.result === "amount_mismatch").length,
    missing: lines.filter((l) => l.result === "missing_at_provider").length,
  };
  const provider = reconProviderLabel(run.provider);
  const when = format(parseISO(run.statement_date), "d MMM");

  function accept() {
    startAccept(async () => {
      const res = await acceptReconMatches(run.id);
      if (!res.ok) {
        toast.error(res.error.detail);
        return;
      }
      toast.success(`${res.data.accepted || counts.matched} matches accepted`);
      router.refresh();
    });
  }

  const actionCell = (line: ReconLine) => {
    if (line.resolution) return <span className="text-caption text-secondary-text">Resolved · {line.resolution.replace(/_/g, " ")}</span>;
    if (!canEdit) return <span className="text-muted">-</span>;
    switch (line.result) {
      case "provider_only":
        return (
          <button type="button" className="font-semibold text-accent hover:underline" onClick={() => setAction({ kind: "attach", line })}>
            Attach to order
          </button>
        );
      case "amount_mismatch":
        return (
          <button type="button" className="font-semibold text-accent hover:underline" onClick={() => setAction({ kind: "review", line })}>
            Review
          </button>
        );
      case "missing_at_provider": {
        const isRefund = /RF-|rf_/i.test(`${line.ledger_label ?? ""} ${line.matched_ref ?? ""}`);
        const href = line.refund_id
          ? `/ops/money/refunds/${line.refund_id}`
          : isRefund
            ? "/ops/money?status=failed"
            : line.order_id
              ? `/ops/orders/${line.order_id}`
              : `/ops/ledger?tab=entries&search=${encodeURIComponent(line.matched_ref ?? "")}`;
        return (
          <Link href={href} className="font-semibold text-signal-bad hover:underline">
            Open failure
          </Link>
        );
      }
      default:
        return <span className="text-muted">-</span>;
    }
  };

  return (
    <section className="overflow-hidden rounded-card border border-border-card bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-3 border-border-hairline border-b px-4 py-4 sm:px-6">
        <div className="min-w-0">
          <p className="text-caption text-secondary-text">
            <Link href="/ops/ledger/reconciliations" className="hover:text-ink hover:underline">
              Reconciliations
            </Link>
          </p>
          <h1 className="font-bold text-heading text-ink">
            Reconciliation - {provider} · {when}
          </h1>
          <p className="text-body text-secondary-text">Provider statement matched against the ledger</p>
        </div>
        {canEdit ? (
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <Button intent="ghost" size="desktop" className="flex-1 sm:flex-none" onClick={() => setUploadOpen(true)}>
              Re-upload statement
            </Button>
            <Button
              size="desktop"
              className="flex-1 sm:flex-none"
              loading={accepting}
              disabled={counts.matched === 0 || Boolean(run.accepted_at)}
              onClick={accept}
            >
              {run.accepted_at ? "Matches accepted" : `Accept ${counts.matched} matches`}
            </Button>
          </div>
        ) : null}
      </header>

      <div className="flex flex-col gap-4 bg-background-desktop p-3 sm:p-6">
        <KpiGrid>
          <KpiCard size="md" label="Statement lines" value={counts.total} />
          <KpiCard size="md" label="Matched" value={counts.matched} tone="good" />
          <KpiCard
            size="md"
            label="Unmatched - provider only"
            value={counts.providerOnly}
            tone="warn"
            emphasis={counts.providerOnly > 0 ? "warn" : undefined}
          />
          <KpiCard size="md" label="Missing at provider" value={counts.missing} tone="bad" emphasis={counts.missing > 0 ? "bad" : undefined} />
        </KpiGrid>

        {lines.length === 0 ? (
          <p className="rounded-card border border-border-card bg-surface px-5 py-8 text-center text-body text-secondary-text">
            This run has no lines.
          </p>
        ) : (
          <>
            <div className="hidden overflow-hidden rounded-card border border-border-card bg-surface md:block">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] border-collapse text-body">
                  <thead className="border-border-hairline border-b bg-table-head">
                    <tr>
                      {["Provider ref", "Phone", "Ledger entry", "Amount", "Result", "Action"].map((h, i) => (
                        <th key={h} className={cn("type-table-head whitespace-nowrap px-3 py-2.5 text-left", i === 0 && "pl-4", i === 5 && "pr-4")}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((line) => {
                      const pill = resultPill(line);
                      const ledger = ledgerLabel(line);
                      return (
                        <tr key={line.id} className="border-border-hairline border-b last:border-0 hover:bg-table-head">
                          <td className="py-3 pr-3 pl-4 font-mono text-secondary-text">{line.provider_ref || "-"}</td>
                          <td className="px-3 py-3 font-mono text-ink">{line.phone ? formatNational(line.phone) : "-"}</td>
                          <td className={cn("px-3 py-3", ledger.missing ? "text-signal-urgent" : "text-ink")}>{ledger.text}</td>
                          <td className="px-3 py-3 font-mono text-ink">{formatWhole(line.amount)}</td>
                          <td className="px-3 py-3">
                            <Pill tone={pill.tone} className="rounded-input-sm px-1.5 font-semibold">
                              {pill.label}
                            </Pill>
                          </td>
                          <td className="py-3 pr-4 pl-3">{actionCell(line)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
            <MobileRows>
              {lines.map((line) => {
                const pill = resultPill(line);
                const ledger = ledgerLabel(line);
                return (
                  <MobileRow
                    key={line.id}
                    title={<span className={ledger.missing ? "text-signal-urgent" : undefined}>{ledger.text}</span>}
                    trailing={formatWhole(line.amount)}
                    meta={
                      <span className="font-mono">
                        {line.provider_ref || "-"}
                        {line.phone ? ` · ${formatNational(line.phone)}` : ""}
                      </span>
                    }
                    status={
                      <>
                        <Pill tone={pill.tone} className="rounded-input-sm px-1.5 font-semibold">
                          {pill.label}
                        </Pill>
                        <span className="ml-auto text-body">{actionCell(line)}</span>
                      </>
                    }
                  />
                );
              })}
            </MobileRows>
          </>
        )}
      </div>

      <StatementUploadDialog
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        defaultProvider={run.provider || "mtn_momo"}
        defaultDate={run.statement_date}
      />
      {action ? <LineActionDialog action={action} onClose={() => setAction(null)} /> : null}
    </section>
  );
}

/** Attach a provider-only payment to an order, or review an amount mismatch. */
function LineActionDialog({ action, onClose }: { action: NonNullable<Action>; onClose: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [orderCode, setOrderCode] = useState("");
  const [decision, setDecision] = useState<"accept_provider_amount" | "flag">("flag");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { line } = action;
  const statement = toPesewas(line.amount);
  const diff = line.diff_amount ? toPesewas(line.diff_amount) : 0;
  const ours = statement - diff;
  const attach = action.kind === "attach";
  const valid = attach ? /^KG-\d+$/i.test(orderCode.trim()) : note.trim().length >= 5;

  function submit() {
    setError(null);
    startTransition(async () => {
      const res = await resolveReconLine(
        line.id,
        attach
          ? { action: "attach_order", order_code: orderCode.trim().toUpperCase(), note: note.trim() || undefined }
          : { action: decision, note: note.trim() },
      );
      if (!res.ok) {
        setError(res.error.detail);
        return;
      }
      toast.success(attach ? `Attached to ${orderCode.trim().toUpperCase()}` : "Line resolved");
      onClose();
      router.refresh();
    });
  }

  return (
    <Dialog
      open
      onClose={pending ? () => undefined : onClose}
      hideClose
      title={attach ? `Attach ${line.provider_ref ?? "payment"} to an order` : `Review ${line.provider_ref ?? "line"}`}
      description={
        attach
          ? `₵${formatWhole(line.amount)} arrived${line.phone ? ` from ${formatNational(line.phone)}` : ""} with no ledger entry. Attaching posts the payment and holds it for that order.`
          : `The statement says ₵${formatPesewasWhole(statement)}; the ledger has ₵${formatPesewasWhole(ours)}.`
      }
      footer={
        <>
          <Button intent="ghost" size="desktop" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button size="desktop" loading={pending} disabled={!valid} onClick={submit}>
            {attach ? "Attach payment" : decision === "flag" ? "Flag for follow-up" : "Post adjustment"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {error ? <Callout tone="error">{error}</Callout> : null}
        {attach ? (
          <Field quiet label="Order code" hint="The order this money belongs to, e.g. KG-10480.">
            {(f) => <Input {...f} value={orderCode} onChange={(e) => setOrderCode(e.target.value)} placeholder="KG-" className="font-mono" />}
          </Field>
        ) : (
          <OptionGrid
            label="Decision"
            value={decision}
            onValueChange={setDecision}
            options={[
              { value: "flag", label: "Flag it", hint: "ask the provider" },
              { value: "accept_provider_amount", label: "Use statement", hint: "posts an adjustment" },
            ]}
          />
        )}
        <Field quiet label={attach ? "Note (optional)" : "Note"}>
          {(f) => <Textarea {...f} value={note} onChange={(e) => setNote(e.target.value)} className="min-h-16" />}
        </Field>
      </div>
    </Dialog>
  );
}

/** "Upload statement" button for the runs list. */
export function UploadStatementButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="desktop" className="w-full sm:w-auto" onClick={() => setOpen(true)}>
        Upload statement
      </Button>
      <StatementUploadDialog open={open} onClose={() => setOpen(false)} />
    </>
  );
}
