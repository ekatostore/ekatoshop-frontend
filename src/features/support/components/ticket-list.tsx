import Link from "next/link";
import type { CSSProperties } from "react";

import { Chip } from "@/features/shop/components/campaign-ui";

import type { Ticket } from "../server";
import { ticketPill } from "../support-view";

/** "My support tickets" rows: subject, status pill, unread dot. */
export function TicketList({ tickets, limit }: { tickets: Ticket[]; limit?: number }) {
  const shown = limit ? tickets.slice(0, limit) : tickets;
  return (
    <ul>
      {shown.map((t, i) => {
        const pill = ticketPill(t.status);
        return (
          <li key={t.id} className="eka-rise border-border-hairline border-t first:border-t-0" style={{ "--i": i } as CSSProperties}>
            <Link href={`/support/${t.id}`} className="-mx-2 flex items-center justify-between gap-3 rounded-box px-2 py-3 transition-colors hover:bg-background-modal">
              <span className="flex min-w-0 items-center gap-2">
                {t.unread_count ? <span className="size-2 shrink-0 rounded-full bg-accent" aria-label={`${t.unread_count} unread`} /> : null}
                <span className="truncate text-body-lg text-ink">{t.subject}</span>
              </span>
              <Chip tone={pill.tone}>{pill.label}</Chip>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
