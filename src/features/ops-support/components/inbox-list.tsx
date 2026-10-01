import Link from "next/link";
import type { CSSProperties } from "react";

import { Avatar, Pill } from "@/components/ui";
import { dayMonth, ghanaTime } from "@/features/shop/campaign-math";
import { cn } from "@/lib/cn";
import { formatNational } from "@/lib/format/phone";

import { slaTone, TOPIC_LABEL, waitLabel, type InboxRow } from "../inbox";

const when = (iso: string, now: Date) => (new Date(iso).toISOString().slice(0, 10) === now.toISOString().slice(0, 10) ? ghanaTime(iso) : dayMonth(iso));

/** Inbox rows: one grid that folds to two lines on phones. */
export function InboxList({ rows, now, replyWithinMinutes }: { rows: InboxRow[]; now: Date; replyWithinMinutes: number | null }) {
  return (
    <ul className="overflow-hidden rounded-card border border-border-card bg-surface">
      {rows.map((r, i) => {
        const unread = r.unread > 0;
        const tone = r.waitingSince ? slaTone(r.waitingSince, now, replyWithinMinutes) : "ok";
        const who = r.customer.name ?? (r.customer.phone ? formatNational(r.customer.phone) : "Customer");
        return (
          <li key={r.id} className="eka-rise border-border-hairline border-t first:border-t-0" style={{ "--i": Math.min(i, 10) } as CSSProperties}>
            <Link
              href={`/ops/support/${r.id}`}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 transition-colors hover:bg-background-modal lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,2fr)_7.5rem] lg:py-3.5"
            >
              <span className="flex min-w-0 items-center gap-2">
                <span aria-hidden className={cn("size-2 shrink-0 rounded-full", unread ? "bg-accent" : "bg-transparent")} />
                <span className={cn("truncate text-body text-ink", unread ? "font-bold" : "font-medium")}>{r.subject}</span>
                {unread ? <span className="sr-only">{r.unread} unread</span> : null}
                {r.topic && TOPIC_LABEL[r.topic] ? <Pill tone="neutral" className="hidden shrink-0 xl:inline-flex">{TOPIC_LABEL[r.topic]}</Pill> : null}
                {r.refundId ? <Pill tone="bad" className="shrink-0">Refund</Pill> : null}
              </span>
              <span className="shrink-0 text-right font-mono text-caption text-secondary-text lg:order-last">{when(r.lastActivityAt, now)}</span>
              <span className="col-span-2 flex min-w-0 items-center gap-2 text-caption text-secondary-text lg:col-span-1 lg:text-body">
                <Avatar name={who} src={r.customer.avatarUrl} size="sm" className="size-6 text-[10px]" />
                <span className="min-w-0 truncate">
                  <span className="text-ink">{who}</span>
                  {r.orderCode ? <span className="font-mono"> · {r.orderCode}</span> : null}
                </span>
              </span>
              <span className="col-span-2 flex min-w-0 items-center gap-2 lg:col-span-1">
                <span className={cn("min-w-0 flex-1 truncate text-body", unread ? "text-ink" : "text-secondary-text")}>
                  {r.previewAuthor === "staff" ? <span className="text-muted">You: </span> : null}
                  {r.preview || <span className="text-muted">No messages yet</span>}
                </span>
                {r.waitingSince && r.status === "open" ? (
                  <span className={cn("shrink-0 rounded-full px-2 py-0.5 font-mono text-caption", tone === "late" ? "bg-pill-bad text-pill-bad-fg" : tone === "due" ? "bg-pill-warn text-pill-warn-fg" : "bg-pill-neutral text-pill-neutral-fg")} title="Waiting for a reply">
                    {waitLabel(r.waitingSince, now)}
                  </span>
                ) : null}
                {r.assignee ? (
                  <span title={`Assigned to ${r.assignee.name}`} className="shrink-0">
                    <Avatar name={r.assignee.name} src={r.assignee.avatarUrl} size="sm" className="size-6 bg-background-modal font-mono text-[10px] text-ink" />
                  </span>
                ) : null}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
