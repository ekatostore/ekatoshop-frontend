import type { AlertFilter, AlertPage, AlertSummary } from "./types";

/**
 * Browser-side calls for staff alerts, through the BFF (same origin, cookie
 * auth). Endpoints are proposed (gap N1) so this uses fetch directly rather
 * than the typed client; swap after `api:sync`.
 */

const BASE = "/api/v1/ops/me/alerts";

/**
 * Header for background requests nobody asked for (the unread-count poll).
 * The BFF won't re-stamp the session cookie for these, and the backend is
 * asked (gap N3) not to slide the token - otherwise an unattended console
 * would never hit its idle timeout.
 */
export const PASSIVE_HEADER = "X-Passive-Request";

export class AlertsHttpError extends Error {
  constructor(readonly status: number) {
    super(`Alerts request failed (${status})`);
    this.name = "AlertsHttpError";
  }
}

/** 404/405/501: the endpoint isn't deployed yet. */
export function isMissingEndpoint(error: unknown): boolean {
  return error instanceof AlertsHttpError && [404, 405, 501].includes(error.status);
}

/** 4xx won't fix itself on retry (401 = signed out, 403 = no access, 404 = not built). */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof AlertsHttpError && error.status >= 400 && error.status < 500) return false;
  return failureCount < 2;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      Accept: "application/json",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
    cache: "no-store",
  });
  if (!response.ok) throw new AlertsHttpError(response.status);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export function fetchSummary({ passive, signal }: { passive: boolean; signal?: AbortSignal }): Promise<AlertSummary> {
  return request<AlertSummary>(`${BASE}/summary/`, {
    signal,
    headers: passive ? { [PASSIVE_HEADER]: "1" } : undefined,
  });
}

export function fetchAlerts({
  filter,
  cursor,
  pageSize,
  signal,
}: {
  filter: AlertFilter;
  cursor?: string;
  pageSize: number;
  signal?: AbortSignal;
}): Promise<AlertPage> {
  const query = new URLSearchParams({ page_size: String(pageSize) });
  if (filter === "unread") query.set("unread", "true");
  if (cursor) query.set("cursor", cursor);
  return request<AlertPage>(`${BASE}/?${query.toString()}`, { signal });
}

export function markRead(id: string): Promise<void> {
  return request<void>(`${BASE}/${encodeURIComponent(id)}/read/`, { method: "POST" });
}

/** Marks everything created at or before `before` - never alerts that arrived after the list was shown. */
export function markAllRead(before: string): Promise<{ marked: number }> {
  return request<{ marked: number }>(`${BASE}/read-all/`, {
    method: "POST",
    body: JSON.stringify({ before }),
  });
}
