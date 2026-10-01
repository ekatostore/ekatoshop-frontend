import Link from "next/link";

import { Card, Pill } from "@/components/ui";
import { formatDate } from "@/lib/format/date";

import type { SupportStatus, SupportThread } from "../types";

function statusMeta(status: SupportStatus): { label: string; tone: "good" | "warn" | "neutral" } {
  switch (status) {
    case "resolved":
      return { label: "Resolved", tone: "good" };
    case "pending":
      return { label: "Awaiting your reply", tone: "warn" };
    default:
      return { label: "Open", tone: "neutral" };
  }
}

export function SupportList({ threads }: { threads: SupportThread[] }) {
  if (threads.length === 0) return null;

  return (
    <Card>
      <ul className="divide-y divide-border-hairline">
        {threads.map((thread) => {
          const meta = statusMeta(thread.status);
          const last = thread.messages[thread.messages.length - 1];
          return (
            <li key={thread.id}>
              <Link href={`/support/${thread.id}`} className="flex flex-col gap-1 px-4 py-3 hover:bg-background-modal">
                <div className="flex items-center justify-between gap-3">
                  <p className="min-w-0 truncate font-medium text-body text-ink">{thread.subject}</p>
                  <Pill tone={meta.tone}>{meta.label}</Pill>
                </div>
                {last ? (
                  <p className="line-clamp-1 text-caption text-secondary-text">{last.body}</p>
                ) : null}
                <p className="text-caption text-muted">{formatDate(thread.created_at)}</p>
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
