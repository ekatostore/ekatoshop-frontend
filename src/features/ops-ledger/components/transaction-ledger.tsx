"use client";

import { format, parseISO } from "date-fns";

import { Button, KpiCard, KpiGrid, MobileRow, MobileRows, Pill } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatPesewasWhole } from "@/lib/format/money";
import type { PillTone } from "@/styles/tokens";

import type { CashDay, CashMovement, MovementKind } from "../cash-ledger";

const KIND_PILL: Record<MovementKind, PillTone> = {
  payment: "good",
  supplier: "info",
  refund: "bad",
  release: "neutral",
  other: "neutral",
};

const STATUS_TEXT: Record<CashMovement["statusTone"], string> = {
  good: "text-signal-good",
  warn: "text-signal-urgent",
  bad: "text-signal-bad",
  info: "text-signal-info",
  neutral: "text-secondary-text",
};

const signed = (p: number) => `${p > 0 ? "+" : p < 0 ? "−" : ""}${formatPesewasWhole(Math.abs(p))}`;
const signedCedi = (p: number) => `${p > 0 ? "+" : p < 0 ? "−" : ""}₵ ${formatPesewasWhole(Math.abs(p))}`;

function amountClass(row: CashMovement) {
  if (row.amount > 0) return "text-signal-good";
  if (row.kind === "refund") return "text-signal-bad";
  return "text-ink";
}

function toCsv(day: CashDay): string {
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const head = ["time", "type", "counterparty", "reference", "amount_ghs", "balance_ghs", "status"];
  const lines = day.rows.map((r) =>
    [
      r.postedAt ? format(parseISO(r.postedAt), "yyyy-MM-dd HH:mm") : "",
      r.typeLabel,
      r.counterparty,
      r.reference ?? "",
      (r.amount / 100).toFixed(2),
      (r.balance / 100).toFixed(2),
      r.status,
    ]
      .map((v) => esc(String(v)))
      .join(","),
  );
  return [head.join(","), ...lines].join("\n");
}

/** "Export ledger" - the day's rows as CSV, built in the browser from what's on screen. */
export function ExportLedgerButton({ day }: { day: CashDay }) {
  return (
    <Button
      intent="ghost"
      size="desktop"
      className="flex-1 sm:flex-none"
      disabled={day.rows.length === 0}
      onClick={() => {
        const blob = new Blob([toCsv(day)], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `ledger-${day.date}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      }}
    >
      Export ledger
    </Button>
  );
}

const HEAD = "type-table-head whitespace-nowrap px-3 py-2.5 text-left";

/** Transaction ledger body (wireframe 25): four totals, then every movement newest first. */
export function TransactionLedger({ day, isToday }: { day: CashDay; isToday: boolean }) {
  const inLabel = isToday ? "In (today)" : `In (${format(parseISO(day.date), "d MMM")})`;
  return (
    <>
      <KpiGrid>
        <KpiCard size="md" label={inLabel} value={signedCedi(day.totals.in)} tone="good" />
        <KpiCard size="md" label="Out - supplier" value={signedCedi(day.totals.outSupplier)} />
        <KpiCard size="md" label="Out - refunds" value={signedCedi(day.totals.outRefunds)} tone="bad" />
        <KpiCard size="md" label="Closing balance" value={`₵ ${formatPesewasWhole(day.totals.closing)}`} />
      </KpiGrid>

      {!day.complete ? (
        <p className="rounded-box border border-callout-warn-border bg-callout-warn px-3.5 py-2.5 text-body text-callout-warn-fg">
          This day has more than 500 journal entries; only the latest are shown.
        </p>
      ) : null}

      {day.rows.length === 0 ? (
        <p className="rounded-card border border-border-card bg-surface px-5 py-8 text-center text-body text-secondary-text">
          No money moved in or out on this day.
        </p>
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-card border border-border-card bg-surface md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] border-collapse text-body">
                <thead className="border-border-hairline border-b bg-table-head">
                  <tr>
                    <th className={cn(HEAD, "pl-4")}>Time</th>
                    <th className={HEAD}>Type</th>
                    <th className={HEAD}>Counterparty</th>
                    <th className={HEAD}>Reference</th>
                    <th className={HEAD}>Amount</th>
                    <th className={HEAD}>Balance</th>
                    <th className={cn(HEAD, "pr-4")}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {day.rows.map((r) => (
                    <tr key={r.id} className="border-border-hairline border-b last:border-0 hover:bg-table-head">
                      <td className="py-3 pr-3 pl-4 font-mono text-secondary-text">
                        {r.postedAt ? format(parseISO(r.postedAt), "HH:mm") : "-"}
                      </td>
                      <td className="px-3 py-3">
                        <Pill tone={KIND_PILL[r.kind]} className="rounded-input-sm px-1.5 font-semibold">
                          {r.typeLabel}
                        </Pill>
                      </td>
                      <td className="max-w-[280px] truncate px-3 py-3 text-ink">{r.counterparty}</td>
                      <td className="px-3 py-3 font-mono text-secondary-text">{r.reference ?? "-"}</td>
                      <td className={cn("px-3 py-3 font-mono", amountClass(r))}>{signed(r.amount)}</td>
                      <td className="px-3 py-3 font-mono text-ink">{formatPesewasWhole(r.balance)}</td>
                      <td className={cn("py-3 pr-4 pl-3 font-medium", STATUS_TEXT[r.statusTone])}>{r.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <MobileRows>
            {day.rows.map((r) => (
              <MobileRow
                key={r.id}
                title={r.counterparty}
                trailing={<span className={amountClass(r)}>{signed(r.amount)}</span>}
                meta={
                  <span className="font-mono">
                    {r.postedAt ? format(parseISO(r.postedAt), "HH:mm") : "-"}
                    {r.reference ? ` · ${r.reference}` : ""} · bal {formatPesewasWhole(r.balance)}
                  </span>
                }
                status={
                  <>
                    <Pill tone={KIND_PILL[r.kind]} className="rounded-input-sm px-1.5 font-semibold">
                      {r.typeLabel}
                    </Pill>
                    <span className={cn("text-caption font-medium", STATUS_TEXT[r.statusTone])}>{r.status}</span>
                  </>
                }
              />
            ))}
          </MobileRows>
        </>
      )}
    </>
  );
}
