import "server-only";

import { subDays } from "date-fns";

import { isApiError } from "@/lib/api/errors";
import { rawServerJson } from "@/lib/api/raw-server";
import { serverApi, unwrap } from "@/lib/api/server";
import { toPesewas } from "@/lib/format/money";
import type { Paginated } from "@/features/shop/types";

import type { Refund, RefundQuery, RefundStatus, RefundSummary, Transfer, TransferQuery } from "./types";

export async function listRefunds(query: RefundQuery = {}): Promise<Paginated<Refund>> {
  const api = await serverApi("staff");
  return (await unwrap(api.GET("/api/v1/finance/refunds/", { params: { query } }))) as Paginated<Refund>;
}

export async function getRefund(id: string): Promise<Refund | null> {
  try {
    const api = await serverApi("staff");
    return (await unwrap(api.GET("/api/v1/finance/refunds/{id}/", { params: { path: { id } } }))) as Refund;
  } catch (error) {
    if (isApiError(error) && error.status === 404) return null;
    throw error;
  }
}

export async function listTransfers(query: TransferQuery = {}): Promise<Paginated<Transfer>> {
  const api = await serverApi("staff");
  return (await unwrap(api.GET("/api/v1/finance/transfers/", { params: { query } }))) as Paginated<Transfer>;
}

const MAX_PAGES = 8;

/**
 * Every refund in a status, newest first, up to 200 (8 pages). Used for the
 * batch breakdown and the summary fallback; the queue is small in practice.
 * `until` stops early once rows are older than the cut-off.
 */
export async function listAllRefunds(status: RefundStatus, until?: Date): Promise<{ rows: Refund[]; complete: boolean }> {
  const rows: Refund[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const data = await listRefunds({ status, page });
    rows.push(...data.results);
    const oldest = data.results[data.results.length - 1];
    if (!data.next) return { rows, complete: true };
    if (until && oldest && new Date(oldest.created_at) < until) return { rows, complete: true };
  }
  return { rows, complete: false };
}

function sum(rows: Refund[]): string {
  return (rows.reduce((n, r) => n + toPesewas(r.amount), 0) / 100).toFixed(2);
}

/**
 * The four headline cards. Proposed GET finance/refunds/summary/ first; until
 * it exists, counts come from each status list and amounts from paging
 * through it (null when the status has more than 200 rows).
 */
export async function getRefundSummary(now: Date = new Date()): Promise<RefundSummary> {
  const direct = await rawServerJson<RefundSummary>("staff", "/api/v1/finance/refunds/summary/").catch(() => null);
  if (direct?.queued) return direct;

  const since = subDays(now, 30);
  const [queued, processing, failed, completed] = await Promise.all([
    listAllRefunds("queued"),
    listAllRefunds("processing"),
    listAllRefunds("failed"),
    listAllRefunds("completed", subDays(now, 60)),
  ]);
  const recent = completed.rows.filter((r) => r.completed_at && new Date(r.completed_at) >= since);
  const pack = (x: { rows: Refund[]; complete: boolean }) => ({
    count: x.rows.length,
    amount: x.complete ? sum(x.rows) : null,
  });
  return {
    queued: pack(queued),
    processing: pack(processing),
    failed: pack(failed),
    completed_30d: { count: recent.length, amount: completed.complete ? sum(recent) : null },
  };
}
