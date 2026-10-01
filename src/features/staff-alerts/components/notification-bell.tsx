"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";

import { CountBadge, Skeleton } from "@/components/ui";
import { cn } from "@/lib/cn";

import { isMissingEndpoint } from "../api";
import { bellLabel, newestCreatedAt } from "../format";
import { flattenFeed, useAlertFeed, useAlertSummary, useFeedSync, useMarkAllRead, useMarkRead } from "../hooks";
import type { StaffAlert } from "../types";
import { useNow } from "../use-now";
import { AlertItem } from "./alert-item";

/** How many alerts the popover shows; the rest are on /ops/notifications. */
const PANEL_SIZE = 8;

/**
 * The console's bell (design: "Notifications · Mark all read … View all
 * activity"). Sits in the top bar between the page actions and the avatar.
 *
 * ≥ sm  a 380px popover anchored under the bell.
 * < sm  a full-width sheet under the top bar, over a scrim, so a tap outside
 *       closes it without also pressing whatever is underneath.
 *
 * Closes on: outside click, Escape (focus returns to the bell), tabbing out,
 * choosing an alert, or any navigation. Non-modal - the page stays usable.
 */
export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const panelId = useId();
  const headingId = useId();

  const summary = useAlertSummary();
  const unavailable = isMissingEndpoint(summary.error);
  const unread = summary.data?.unread ?? 0;
  useFeedSync(summary.data?.latest_at ?? null);

  const feed = useAlertFeed("all", { pageSize: PANEL_SIZE, enabled: open && !unavailable });
  const alerts = flattenFeed(feed.data).slice(0, PANEL_SIZE);
  const markRead = useMarkRead();
  const markAll = useMarkAllRead();
  const now = useNow(open);

  const close = useCallback((returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  }, []);

  // Any navigation closes it (covers links inside the panel and browser back).
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    headingRef.current?.focus();
    const onPointer = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) close(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        close(true);
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  function activate(alert: StaffAlert) {
    if (!alert.read_at) markRead.mutate(alert);
    close(false);
  }

  // Cut-off = the newest alert the person has actually seen in the list.
  const cutoff = newestCreatedAt(alerts);
  const canMarkAll = unread > 0 && cutoff !== null && !markAll.isPending;

  return (
    <div
      ref={rootRef}
      className="relative shrink-0"
      onBlur={(event) => {
        const next = event.relatedTarget as Node | null;
        if (open && next && rootRef.current && !rootRef.current.contains(next)) close(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-label={bellLabel(unread)}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-haspopup="dialog"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "relative grid size-9 place-items-center rounded-btn-desktop border transition-colors",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
          open
            ? "border-accent/50 bg-surface text-accent"
            : "border-transparent text-secondary-text hover:bg-background-modal hover:text-ink",
        )}
      >
        <Bell className="size-[18px]" aria-hidden />
        <CountBadge count={unread} className="absolute -top-1 -right-1 ring-2 ring-surface" />
      </button>

      {open ? (
        <>
          <div aria-hidden className="fixed inset-0 z-40 bg-ink/20 sm:hidden" onClick={() => close(false)} />
          <section
            id={panelId}
            role="dialog"
            aria-modal="false"
            aria-labelledby={headingId}
            className={cn(
              "z-50 flex flex-col overflow-hidden rounded-card border border-border-card bg-surface shadow-modal",
              "fixed inset-x-2 top-[calc(env(safe-area-inset-top)+3.25rem)] max-h-[calc(100dvh-env(safe-area-inset-top)-4.5rem)]",
              "sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:max-h-[min(560px,calc(100dvh-5rem))] sm:w-[380px]",
              "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:duration-150",
            )}
          >
            <header className="flex items-center justify-between gap-3 border-border-hairline border-b px-4 py-3.5 sm:px-5">
              <h2 ref={headingRef} id={headingId} tabIndex={-1} className="font-bold text-title text-ink outline-none">
                Notifications
              </h2>
              {!unavailable ? (
                <button
                  type="button"
                  disabled={!canMarkAll}
                  onClick={() => cutoff && markAll.mutate(cutoff)}
                  className="rounded-input-sm font-semibold text-accent text-body hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-default disabled:text-muted disabled:no-underline"
                >
                  Mark all read
                </button>
              ) : null}
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" aria-busy={feed.isPending && !unavailable}>
              <PanelBody
                unavailable={unavailable}
                pending={feed.isPending}
                failed={feed.isError && !unavailable}
                onRetry={() => void feed.refetch()}
                alerts={alerts}
                now={now}
                onActivate={activate}
              />
            </div>

            <footer className="border-border-hairline border-t">
              <Link
                href="/ops/notifications"
                onClick={() => close(false)}
                className="block px-5 py-3 text-center font-semibold text-accent text-body hover:bg-table-head focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
              >
                View all activity
              </Link>
            </footer>
          </section>
        </>
      ) : null}
    </div>
  );
}

function PanelBody({
  unavailable,
  pending,
  failed,
  onRetry,
  alerts,
  now,
  onActivate,
}: {
  unavailable: boolean;
  pending: boolean;
  failed: boolean;
  onRetry: () => void;
  alerts: StaffAlert[];
  now: Date;
  onActivate: (alert: StaffAlert) => void;
}) {
  if (unavailable) {
    return (
      <PanelMessage
        title="Alerts aren’t switched on yet"
        body="MOQ, refund, PO and campaign alerts for your areas will show here once the alert service is live."
      />
    );
  }
  if (pending) {
    return (
      <ul aria-label="Loading notifications" className="flex flex-col">
        {[0, 1, 2].map((i) => (
          <li key={i} className="flex gap-3 border-border-hairline border-b px-5 py-3.5 last:border-0">
            <Skeleton className="mt-1 size-2 rounded-full" />
            <div className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3 w-12" />
            </div>
          </li>
        ))}
      </ul>
    );
  }
  if (failed) {
    return (
      <PanelMessage
        title="Notifications didn’t load"
        body="Check your connection."
        action={
          <button type="button" onClick={onRetry} className="font-semibold text-accent text-body hover:underline">
            Try again
          </button>
        }
      />
    );
  }
  if (alerts.length === 0) {
    return <PanelMessage title="You’re all caught up" body="Alerts for campaigns, POs, refunds and payouts you can see will show up here." />;
  }
  return (
    <ul className="flex flex-col">
      {alerts.map((alert) => (
        <li key={alert.id} className="border-border-hairline border-b last:border-0">
          <AlertItem alert={alert} now={now} onActivate={onActivate} />
        </li>
      ))}
    </ul>
  );
}

function PanelMessage({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1.5 px-6 py-10 text-center">
      <span className="mb-1 grid size-10 place-items-center rounded-full bg-background-modal text-muted">
        <Bell className="size-[18px]" aria-hidden />
      </span>
      <p className="font-semibold text-body-lg text-ink">{title}</p>
      <p className="max-w-[18rem] text-body text-secondary-text">{body}</p>
      {action}
    </div>
  );
}
