"use client";

import { format, parseISO } from "date-fns";
import Link from "next/link";
import { useState } from "react";

import { Dialog, EmptyState, MobileRow, MobileRows, Table, TableScroll, TBody, Td, Th, THead, Tr } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format/date";

import { auditActor, auditSummary, auditTargetHref, auditTargetLabel, auditTone } from "../audit-format";
import type { AuditLog, AuditTone } from "../types";

const TONE_TEXT: Record<AuditTone, string> = {
  good: "font-semibold text-signal-good",
  bad: "font-semibold text-signal-bad",
  neutral: "text-ink",
};

function fullTime(iso: string): string {
  const date = parseISO(iso);
  return Number.isNaN(date.getTime()) ? iso : format(date, "EEE d MMM yyyy, HH:mm:ss");
}

function When({ iso }: { iso: string }) {
  return (
    <time dateTime={iso} title={fullTime(iso)}>
      {formatDateTime(iso)}
    </time>
  );
}

function TargetCell({ row }: { row: AuditLog }) {
  const label = auditTargetLabel(row);
  if (!label) return <span className="text-muted">-</span>;
  const href = auditTargetHref(row);
  const cls = "font-mono text-body-sm";
  return href ? (
    <Link href={href} className={cn(cls, "text-secondary-text underline-offset-2 hover:text-accent hover:underline")}>
      {label}
    </Link>
  ) : (
    <span className={cn(cls, "text-secondary-text")}>{label}</span>
  );
}

/**
 * The audit log table (design: WHEN · ACTOR · ACTION · TARGET).
 *
 * md+   a table. The action text opens the entry's details; the target links
 *       straight to the object.
 * < md  one card per entry - action first (it's what people scan for), then
 *       when and who. Tapping opens the same details, which carry the target
 *       link, so nothing is lost on a phone.
 */
export function AuditPanel({ rows, filtered = false, clearHref }: { rows: AuditLog[]; filtered?: boolean; clearHref?: string }) {
  const [selected, setSelected] = useState<AuditLog | null>(null);

  if (rows.length === 0) {
    return filtered ? (
      <EmptyState
        title="No entries match these filters"
        description="Try a different actor or search term."
        action={clearHref ? <Link href={clearHref} className="text-body text-accent hover:underline">Clear filters</Link> : undefined}
      />
    ) : (
      <EmptyState title="No audit entries yet" description="Money, campaign and admin actions are recorded here as they happen." />
    );
  }

  return (
    <>
      <TableScroll className="hidden rounded-card border border-border-card bg-surface md:block">
        <Table>
          <caption className="sr-only">Audit log, newest first</caption>
          <THead className="bg-table-head">
            <Tr className="hover:bg-transparent">
              <Th className="w-36 pl-4">When</Th>
              <Th className="w-44">Actor</Th>
              <Th>Action</Th>
              <Th className="w-36 pr-4">Target</Th>
            </Tr>
          </THead>
          <TBody>
            {rows.map((row) => {
              const actor = auditActor(row);
              const tone = auditTone(row);
              return (
                <Tr key={row.id}>
                  <Td className="whitespace-nowrap py-3 pl-4 font-mono text-body-sm text-secondary-text">
                    <When iso={row.occurred_at} />
                  </Td>
                  <Td className={cn("py-3", actor.isSystem ? "text-secondary-text" : "text-ink")}>{actor.label}</Td>
                  <Td className="py-3">
                    <button
                      type="button"
                      onClick={() => setSelected(row)}
                      className={cn(
                        "rounded-input-sm text-left underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                        TONE_TEXT[tone],
                      )}
                    >
                      {auditSummary(row)}
                    </button>
                  </Td>
                  <Td className="whitespace-nowrap py-3 pr-4">
                    <TargetCell row={row} />
                  </Td>
                </Tr>
              );
            })}
          </TBody>
        </Table>
      </TableScroll>

      <MobileRows>
        {rows.map((row) => {
          const actor = auditActor(row);
          const target = auditTargetLabel(row);
          return (
            <MobileRow
              key={row.id}
              onClick={() => setSelected(row)}
              title={<span className={cn("block whitespace-normal", TONE_TEXT[auditTone(row)])}>{auditSummary(row)}</span>}
              trailing={target ? <span className="text-body-sm text-secondary-text">{target}</span> : undefined}
              meta={
                <>
                  <span className="font-mono">
                    <When iso={row.occurred_at} />
                  </span>
                  <span aria-hidden> · </span>
                  <span className={actor.isSystem ? "text-muted" : undefined}>{actor.label}</span>
                </>
              }
            />
          );
        })}
      </MobileRows>

      <AuditDetails row={selected} onClose={() => setSelected(null)} />
    </>
  );
}

function AuditDetails({ row, onClose }: { row: AuditLog | null; onClose: () => void }) {
  const actor = row ? auditActor(row) : null;
  const href = row ? auditTargetHref(row) : null;
  const target = row ? auditTargetLabel(row) : null;
  const metaText = row?.metadata != null && !(typeof row.metadata === "object" && Object.keys(row.metadata as object).length === 0)
    ? JSON.stringify(row.metadata, null, 2)
    : "";

  return (
    <Dialog open={row !== null} onClose={onClose} size="md" title={row ? auditSummary(row) : "Audit entry"}>
      {row && actor ? (
        <div className="flex flex-col gap-4 text-body">
          <dl className="grid grid-cols-[88px_minmax(0,1fr)] gap-x-3 gap-y-2 sm:grid-cols-[110px_minmax(0,1fr)]">
            <dt className="text-secondary-text">When</dt>
            <dd className="text-ink">
              <time dateTime={row.occurred_at}>{fullTime(row.occurred_at)}</time>
            </dd>
            <dt className="text-secondary-text">Actor</dt>
            <dd className="text-ink">
              {actor.label}
              {row.actor && !actor.isSystem ? <span className="ml-2 break-all font-mono text-caption text-muted">{row.actor}</span> : null}
            </dd>
            <dt className="text-secondary-text">Action code</dt>
            <dd className="break-all font-mono text-body-sm text-ink">{row.action}</dd>
            <dt className="text-secondary-text">Target</dt>
            <dd className="min-w-0 text-ink">
              {target ? (
                href ? (
                  <Link href={href} onClick={onClose} className="font-mono text-body-sm text-accent hover:underline">
                    Open {target}
                  </Link>
                ) : (
                  <span className="font-mono text-body-sm">{target}</span>
                )
              ) : (
                "-"
              )}
            </dd>
          </dl>
          {metaText ? (
            <div className="flex flex-col gap-1">
              <p className="text-label text-secondary-text">Recorded details</p>
              <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-box bg-background-modal p-3 font-mono text-caption text-ink">
                {metaText}
              </pre>
            </div>
          ) : null}
        </div>
      ) : null}
    </Dialog>
  );
}
