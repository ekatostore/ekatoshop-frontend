"use client";

import { ChevronDown, ChevronRight, Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Fragment, useCallback, useState } from "react";

import { DatePicker, EmptyState, Select, Table, TableScroll, TBody, Td, Th, THead, Tr } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format/date";
import { formatGhs } from "@/lib/format/money";

import { SOURCE_TYPES, type JournalEntry } from "../types";

/** Double-entry journal browser: filter by source type / date range / search,
 *  and expand any entry to see its balanced debit/credit lines. Entries carry
 *  their lines already, so expanding costs no extra fetch. */
export function JournalBrowser({ entries }: { entries: JournalEntry[] }) {
  const router = useRouter();
  const params = useSearchParams();
  const [term, setTerm] = useState(params.get("search") ?? "");
  const [openRows, setOpenRows] = useState<Set<string>>(new Set());

  const setParam = useCallback(
    (updates: Record<string, string | null>) => {
      const next = new URLSearchParams(params.toString());
      next.set("tab", "journal");
      for (const [key, value] of Object.entries(updates)) {
        if (!value) next.delete(key);
        else next.set(key, value);
      }
      if (!("page" in updates)) next.delete("page");
      router.push(`/ops/ledger?${next.toString()}`);
    },
    [params, router],
  );

  function toggle(id: string) {
    setOpenRows((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function debitTotal(entry: JournalEntry): string {
    const sum = entry.lines.reduce((acc, l) => acc + (Number(l.debit_amount) || 0), 0);
    return sum.toFixed(2);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <form className="flex-1" onSubmit={(e) => { e.preventDefault(); setParam({ search: term.trim() || null }); }}>
          <div className="flex h-input-mobile items-center gap-2 rounded-input-sm border border-border bg-surface px-3 focus-within:border-accent lg:h-input-desktop">
            <Search className="size-4 text-muted" />
            <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search description" aria-label="Search journal" className="min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-muted" />
          </div>
        </form>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Select value={params.get("source_type") ?? ""} onChange={(e) => setParam({ source_type: e.target.value || null })} aria-label="Source type">
            <option value="">All sources</option>
            {SOURCE_TYPES.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </Select>
          <DatePicker variant="filter" filterLabel="From" placeholder="Any" value={params.get("posted_from") ?? ""} max={params.get("posted_to") ?? undefined} onValueChange={(v) => setParam({ posted_from: v || null })} />
          <DatePicker variant="filter" filterLabel="To" placeholder="Any" value={params.get("posted_to") ?? ""} min={params.get("posted_from") ?? undefined} onValueChange={(v) => setParam({ posted_to: v || null })} />
        </div>
      </div>

      {entries.length === 0 ? (
        <EmptyState title="No journal entries" description="Adjust the filters or wait for ledger activity." />
      ) : (
        <TableScroll className="rounded-card border border-border-card bg-surface">
          <Table>
            <THead>
              <Tr>
                <Th className="w-8" />
                <Th className="text-right">#</Th>
                <Th>Posted</Th>
                <Th>Source</Th>
                <Th>Description</Th>
                <Th className="text-right">Amount</Th>
              </Tr>
            </THead>
            <TBody>
              {entries.map((entry) => {
                const isOpen = openRows.has(entry.id);
                return (
                  <Fragment key={entry.id}>
                    <Tr>
                      <Td>
                        <button type="button" onClick={() => toggle(entry.id)} aria-label={isOpen ? "Collapse" : "Expand"} className="text-secondary-text hover:text-ink">
                          {isOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                        </button>
                      </Td>
                      <Td className="text-right font-mono text-caption text-muted">{entry.entry_no}</Td>
                      <Td className="whitespace-nowrap text-secondary-text">{entry.posted_at ? formatDateTime(entry.posted_at) : "-"}</Td>
                      <Td className="capitalize">{entry.source_type.replace(/_/g, " ")}</Td>
                      <Td className="max-w-xs truncate">{entry.description || "-"}</Td>
                      <Td className="text-right font-mono">{formatGhs(debitTotal(entry))}</Td>
                    </Tr>
                    {isOpen ? (
                      <Tr>
                        <Td />
                        <Td colSpan={5}>
                          <div className="rounded-box bg-background-modal p-2">
                            {entry.lines.map((line) => (
                              <div key={line.id} className={cn("flex items-center justify-between gap-3 px-2 py-1 text-caption")}>
                                <span className="text-ink">
                                  <span className="font-mono text-muted">{line.account_code}</span> {line.account_name ?? ""}
                                </span>
                                <span className="flex gap-4 font-mono tabular-nums">
                                  <span className="w-24 text-right text-ink">{Number(line.debit_amount) ? formatGhs(line.debit_amount) : ""}</span>
                                  <span className="w-24 text-right text-secondary-text">{Number(line.credit_amount) ? formatGhs(line.credit_amount) : ""}</span>
                                </span>
                              </div>
                            ))}
                          </div>
                        </Td>
                      </Tr>
                    ) : null}
                  </Fragment>
                );
              })}
            </TBody>
          </Table>
        </TableScroll>
      )}
    </div>
  );
}
