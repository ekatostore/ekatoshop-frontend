"use client";

import { format, parseISO } from "date-fns";
import Link from "next/link";

import { cn } from "@/lib/cn";

import { alertHref, relativeTime, TONE_DOT, TONE_LABEL, toneOf } from "../format";
import type { StaffAlert } from "../types";

/**
 * One alert: tone dot · title · one-line body · age. Unread rows sit on a
 * tinted ground. The whole row is the target (a link when the alert points
 * at something, else a button that just marks it read).
 */
export function AlertItem({
  alert,
  now,
  onActivate,
  className,
}: {
  alert: StaffAlert;
  now: Date;
  /** Called before navigation - mark read, close the popover. */
  onActivate: (alert: StaffAlert) => void;
  className?: string;
}) {
  const tone = toneOf(alert);
  const unread = !alert.read_at;
  const href = alertHref(alert);
  const created = parseISO(alert.created_at);

  const body = (
    <>
      <span aria-hidden className={cn("mt-[5px] size-2 shrink-0 rounded-full", TONE_DOT[tone], !unread && "opacity-60")} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="sr-only">
          {unread ? "Unread. " : ""}
          {TONE_LABEL[tone]}:{" "}
        </span>
        <span className={cn("text-body-lg text-ink", unread ? "font-semibold" : "font-medium")}>{alert.title}</span>
        {alert.body ? <span className="text-body text-secondary-text">{alert.body}</span> : null}
        <time
          dateTime={alert.created_at}
          title={Number.isNaN(created.getTime()) ? undefined : format(created, "EEE d MMM yyyy, HH:mm")}
          className="mt-1 font-mono text-caption text-muted"
        >
          {relativeTime(alert.created_at, now)}
        </time>
      </span>
    </>
  );

  const rowClass = cn(
    "flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors sm:px-5",
    unread ? "bg-table-head hover:bg-background-modal" : "bg-surface hover:bg-table-head",
    "focus-visible:relative focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent",
    className,
  );

  return href ? (
    <Link href={href} onClick={() => onActivate(alert)} className={rowClass}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={() => onActivate(alert)} className={rowClass}>
      {body}
    </button>
  );
}
