import "server-only";

import { isApiError } from "@/lib/api/errors";
import { rawServerJson } from "@/lib/api/raw-server";
import { normalizeMessage, type ChatMessage } from "@/features/support/support-view";

import { byActivity, toRow, type InboxRow, type StaffThreadRaw, type ThreadStatus } from "./inbox";

/** Staff reads for the support inbox (engagement/support/, messaging: view). */

export interface InboxQuery {
  status?: ThreadStatus;
  search?: string;
  topic?: string;
  unread?: boolean;
  hasRefund?: boolean;
  mine?: boolean;
  page?: number;
  customer?: string;
  order?: string;
  refund?: string;
}

type Page<T> = { count?: number; next?: string | null; results: T[] } | T[];

export async function listThreads(q: InboxQuery): Promise<{ rows: InboxRow[]; count: number | null; next: boolean }> {
  const query: Record<string, string | number | undefined> = {
    status: q.status,
    search: q.search || undefined,
    topic: q.topic || undefined,
    unread: q.unread ? "true" : undefined,
    has_refund: q.hasRefund ? "true" : undefined,
    assigned: q.mine ? "me" : undefined,
    customer: q.customer,
    order: q.order,
    refund: q.refund,
    ordering: "-last_activity_at",
    page: q.page && q.page > 1 ? q.page : undefined,
  };
  const d = await rawServerJson<Page<StaffThreadRaw>>("staff", "/api/v1/engagement/support/", { query });
  const list = Array.isArray(d) ? d : d.results;
  // Belt and braces while the backend rolls out its filters: a scoped list never shows someone else's thread.
  const rows = list
    .map(toRow)
    .filter((r) => (!q.customer || !r.customer.id || r.customer.id === q.customer) && (!q.order || r.orderId === q.order) && (!q.refund || r.refundId === q.refund))
    .sort(byActivity);
  return { rows, count: Array.isArray(d) ? d.length : (d.count ?? null), next: Array.isArray(d) ? false : Boolean(d.next) };
}

/** Threads about one customer, order or refund, any status. Empty on error. */
export async function threadsFor(scope: { customer?: string; order?: string; refund?: string }): Promise<InboxRow[]> {
  try {
    return (await listThreads(scope)).rows;
  } catch {
    return [];
  }
}

export interface StaffThread {
  row: InboxRow;
  messages: ChatMessage[];
}

export async function getStaffThread(id: string): Promise<StaffThread | null> {
  try {
    const raw = await rawServerJson<StaffThreadRaw>("staff", `/api/v1/engagement/support/${encodeURIComponent(id)}/`);
    return { row: toRow(raw), messages: (raw.messages ?? []).map(normalizeMessage) };
  } catch (e) {
    if (isApiError(e) && e.status === 404) return null;
    throw e;
  }
}

/** Open conversations with unread customer messages - the sidebar badge. */
export async function supportUnreadCount(): Promise<number | undefined> {
  try {
    const d = await rawServerJson<Page<StaffThreadRaw>>("staff", "/api/v1/engagement/support/", { query: { status: "open", unread: "true", page_size: 1 } });
    if (Array.isArray(d)) return d.filter((t) => (t.unread_count ?? 0) > 0).length;
    return d.count ?? undefined;
  } catch {
    return undefined;
  }
}
