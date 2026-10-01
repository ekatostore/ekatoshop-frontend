"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData, type QueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import { AlertsHttpError, fetchAlerts, fetchSummary, markAllRead, markRead, shouldRetry } from "./api";
import { cursorFrom } from "./format";
import type { AlertFilter, AlertPage, AlertSummary, StaffAlert } from "./types";

/**
 * Data layer for the bell and the notifications page. One cache, so marking
 * something read in the popover is reflected on the page and vice versa.
 *
 * Freshness: the bell polls the cheap summary every minute while the tab is
 * visible (React Query pauses intervals in background tabs) and on focus.
 * When `latest_at` moves, loaded lists are refetched (`useFeedSync`).
 */

export const POLL_MS = 60_000;

export const alertKeys = {
  all: ["staff-alerts"] as const,
  summary: ["staff-alerts", "summary"] as const,
  feeds: ["staff-alerts", "feed"] as const,
  feed: (filter: AlertFilter, pageSize: number) => ["staff-alerts", "feed", filter, pageSize] as const,
};

type FeedData = InfiniteData<AlertPage, string | undefined>;

/** Client errors (signed out, no access, endpoint not built) stop the poll for this page load. */
function stopsPolling(error: unknown): boolean {
  return error instanceof AlertsHttpError && error.status >= 400 && error.status < 500;
}

export function useAlertSummary() {
  return useQuery({
    queryKey: alertKeys.summary,
    queryFn: ({ signal }) => fetchSummary({ passive: true, signal }),
    refetchInterval: (q) => (stopsPolling(q.state.error) ? false : POLL_MS),
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: (q) => !stopsPolling(q.state.error),
    staleTime: POLL_MS / 2,
    retry: shouldRetry,
  });
}

/**
 * When the poll reports a newer alert than the lists we hold, refetch them.
 * Call once, from the always-mounted bell - not per consumer.
 */
export function useFeedSync(latest: string | null) {
  const client = useQueryClient();
  const seen = useRef<string | null>(null);
  useEffect(() => {
    if (latest && seen.current && latest !== seen.current) {
      void client.invalidateQueries({ queryKey: alertKeys.feeds });
    }
    seen.current = latest;
  }, [latest, client]);
}

export function useAlertFeed(filter: AlertFilter, { pageSize, enabled = true }: { pageSize: number; enabled?: boolean }) {
  return useInfiniteQuery({
    queryKey: alertKeys.feed(filter, pageSize),
    queryFn: ({ pageParam, signal }) => fetchAlerts({ filter, cursor: pageParam, pageSize, signal }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => cursorFrom(last.next),
    enabled,
    // Opening the bell should always show current state.
    staleTime: 0,
    refetchOnMount: "always",
    retry: shouldRetry,
  });
}

/**
 * All alerts across loaded pages, deduped. Takes any infinite result: useInfiniteQuery's
 * `data` is InfiniteData<AlertPage> (page param `unknown`), not our cache's FeedData.
 */
export function flattenFeed(data: Pick<FeedData, "pages"> | undefined): StaffAlert[] {
  if (!data) return [];
  const seen = new Set<string>();
  const out: StaffAlert[] = [];
  for (const page of data.pages) {
    for (const alert of page.results) {
      // A cursor page can overlap if an alert was bumped (dedupe) between fetches.
      if (seen.has(alert.id)) continue;
      seen.add(alert.id);
      out.push(alert);
    }
  }
  return out;
}

/* ───────── Optimistic cache edits ───────── */

function patchFeeds(client: QueryClient, update: (alert: StaffAlert) => StaffAlert) {
  client.setQueriesData<FeedData>({ queryKey: alertKeys.feeds }, (data) =>
    data ? { ...data, pages: data.pages.map((p) => ({ ...p, results: p.results.map(update) })) } : data,
  );
}

async function snapshot(client: QueryClient) {
  await client.cancelQueries({ queryKey: alertKeys.all });
  return {
    feeds: client.getQueriesData<FeedData>({ queryKey: alertKeys.feeds }),
    summary: client.getQueryData<AlertSummary>(alertKeys.summary),
  };
}

function restore(client: QueryClient, snap: Awaited<ReturnType<typeof snapshot>> | undefined) {
  if (!snap) return;
  for (const [key, data] of snap.feeds) client.setQueryData(key, data);
  if (snap.summary) client.setQueryData(alertKeys.summary, snap.summary);
}

export function useMarkRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (alert: Pick<StaffAlert, "id" | "read_at">) => markRead(alert.id),
    onMutate: async (alert: Pick<StaffAlert, "id" | "read_at">) => {
      const snap = await snapshot(client);
      if (alert.read_at) return snap;
      const now = new Date().toISOString();
      patchFeeds(client, (a) => (a.id === alert.id && !a.read_at ? { ...a, read_at: now } : a));
      client.setQueryData<AlertSummary>(alertKeys.summary, (s) => (s ? { ...s, unread: Math.max(0, s.unread - 1) } : s));
      return snap;
    },
    onError: (_error, _alert, snap) => restore(client, snap),
    onSettled: () => client.invalidateQueries({ queryKey: alertKeys.summary }),
  });
}

export function useMarkAllRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (before: string) => markAllRead(before),
    onMutate: async (before: string) => {
      const snap = await snapshot(client);
      const cutoff = Date.parse(before);
      const now = new Date().toISOString();
      patchFeeds(client, (a) => (!a.read_at && Date.parse(a.created_at) <= cutoff ? { ...a, read_at: now } : a));
      client.setQueryData<AlertSummary>(alertKeys.summary, (s) => (s ? { ...s, unread: 0 } : s));
      return snap;
    },
    onError: (_error, _before, snap) => restore(client, snap),
    // The server knows whether anything arrived after the cut-off.
    onSettled: () => client.invalidateQueries({ queryKey: alertKeys.all }),
  });
}
