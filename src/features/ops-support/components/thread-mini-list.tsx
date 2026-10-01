import { MessageSquare } from "lucide-react";
import Link from "next/link";

import { Pill } from "@/components/ui";
import { dayMonth } from "@/features/shop/campaign-math";

import type { InboxRow } from "../inbox";

const TONE = { open: "info", pending: "warn", resolved: "good" } as const;
const LABEL = { open: "Open", pending: "Waiting", resolved: "Resolved" } as const;

/** Compact thread list for a customer, order or refund. */
export function ThreadMiniList({ rows, empty = "No support conversations." }: { rows: InboxRow[]; empty?: string }) {
  if (!rows.length) {
    return (
      <p className="flex items-center gap-2 py-2 text-body text-secondary-text">
        <MessageSquare className="size-4" aria-hidden /> {empty}
      </p>
    );
  }
  return (
    <ul>
      {rows.map((r) => (
        <li key={r.id} className="border-border-hairline border-t first:border-t-0">
          <Link href={`/ops/support/${r.id}`} className="-mx-2 flex items-center justify-between gap-3 rounded-box px-2 py-2.5 hover:bg-background-modal">
            <span className="min-w-0">
              <span className={r.unread ? "block truncate font-bold text-body text-ink" : "block truncate font-medium text-body text-ink"}>{r.subject}</span>
              <span className="block truncate text-caption text-secondary-text">{r.preview || "No messages yet"}</span>
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1">
              <Pill tone={TONE[r.status]}>{LABEL[r.status]}</Pill>
              <span className="font-mono text-caption text-muted">{dayMonth(r.lastActivityAt)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
