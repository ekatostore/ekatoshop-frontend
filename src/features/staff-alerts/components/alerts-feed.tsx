"use client";

import { Bell } from "lucide-react";
import Link from "next/link";

import { Button, EmptyState, Skeleton } from "@/components/ui";

import { isMissingEndpoint } from "../api";
import { groupByDay, newestCreatedAt } from "../format";
import { flattenFeed, useAlertFeed, useAlertSummary, useMarkAllRead, useMarkRead } from "../hooks";
import type { AlertFilter, StaffAlert } from "../types";
import { useNow } from "../use-now";
import { AlertItem } from "./alert-item";

const PAGE_SIZE = 20;

/** "Mark all read" for the page header - shares the bell's cache and cut-off rule. */
export function MarkAllReadButton({ filter }: { filter: AlertFilter }) {
  const summary = useAlertSummary();
  const feed = useAlertFeed(filter, { pageSize: PAGE_SIZE, enabled: !isMissingEndpoint(summary.error) });
  const markAll = useMarkAllRead();
  const cutoff = newestCreatedAt(flattenFeed(feed.data));
  const unread = summary.data?.unread ?? 0;
  if (isMissingEndpoint(summary.error)) return null;
  return (
    <Button
      intent="ghost"
      size="desktop"
      disabled={unread === 0 || !cutoff}
      loading={markAll.isPending}
      onClick={() => cutoff && markAll.mutate(cutoff)}
    >
      Mark all read
    </Button>
  );
}

/**
 * /ops/notifications body: every alert, newest first, grouped by day, with
 * "Load more" (the API pages by cursor, so new arrivals never shift what's
 * already on screen).
 */
export function AlertsFeed({ filter }: { filter: AlertFilter }) {
  const summary = useAlertSummary();
  const unavailable = isMissingEndpoint(summary.error);
  const feed = useAlertFeed(filter, { pageSize: PAGE_SIZE, enabled: !unavailable });
  const markRead = useMarkRead();
  const now = useNow(true, 60_000);
  const alerts = flattenFeed(feed.data);

  function activate(alert: StaffAlert) {
    if (!alert.read_at) markRead.mutate(alert);
  }

  if (unavailable) {
    return (
      <EmptyState
        icon={Bell}
        title="Alerts aren’t switched on yet"
        description="MOQ, refund, PO and campaign alerts for your areas will show here once the alert service is live."
      />
    );
  }

  if (feed.isPending) {
    return (
      <div className="flex flex-col gap-2 rounded-card border border-border-card bg-surface p-4" aria-busy>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex gap-3 py-2">
            <Skeleton className="mt-1 size-2 rounded-full" />
            <div className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3.5 w-5/6" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (feed.isError) {
    return (
      <EmptyState
        title="Notifications didn’t load"
        description="Check your connection and try again."
        action={
          <Button intent="ghost" size="desktop" onClick={() => void feed.refetch()}>
            Try again
          </Button>
        }
      />
    );
  }

  if (alerts.length === 0) {
    return filter === "unread" ? (
      <EmptyState
        icon={Bell}
        title="You’re all caught up"
        description="Nothing unread."
        action={
          <Link href="/ops/notifications" className="text-body text-accent hover:underline">
            See all notifications
          </Link>
        }
      />
    ) : (
      <EmptyState
        icon={Bell}
        title="No notifications yet"
        description={
          <>
            Alerts for the areas you work in land here. Choose which ones reach you in{" "}
            <Link href="/ops/account?tab=notifications" className="text-accent hover:underline">
              My notifications
            </Link>
            .
          </>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {groupByDay(alerts, now).map((group) => (
        <section key={group.label} aria-label={group.label} className="flex flex-col gap-2">
          <h2 className="px-1 font-semibold text-body text-secondary-text">{group.label}</h2>
          <ul className="overflow-hidden rounded-card border border-border-card bg-surface">
            {group.items.map((alert) => (
              <li key={alert.id} className="border-border-hairline border-b last:border-0">
                <AlertItem alert={alert} now={now} onActivate={activate} />
              </li>
            ))}
          </ul>
        </section>
      ))}

      {feed.hasNextPage ? (
        <div className="flex justify-center">
          <Button intent="ghost" size="desktop" loading={feed.isFetchingNextPage} onClick={() => void feed.fetchNextPage()}>
            Load more
          </Button>
        </div>
      ) : alerts.length > PAGE_SIZE ? (
        <p className="text-center text-caption text-muted">You’ve reached the end.</p>
      ) : null}
    </div>
  );
}
