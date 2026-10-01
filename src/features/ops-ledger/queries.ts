import "server-only";

import { isApiError } from "@/lib/api/errors";
import { serverApi, unwrap } from "@/lib/api/server";
import type { Paginated } from "@/features/shop/types";

import type { AccountBalance, FinancialSummary, JournalEntry, JournalQuery, ReconciliationRun, Settlement, SourceType } from "./types";

/** Extract a list from a response that may be a bare array, a DRF page
 *  ({ results }), or a custom envelope - these ledger endpoints are custom
 *  APIViews, not always paginated. Never returns undefined. */
function asArray<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === "object") {
    const rec = data as Record<string, unknown>;
    for (const key of ["results", "accounts", "balances", "items", "data"]) {
      if (Array.isArray(rec[key])) return rec[key] as T[];
    }
  }
  return [];
}

export async function getFinancialSummary(): Promise<FinancialSummary> {
  const api = await serverApi("staff");
  return (await unwrap(api.GET("/api/v1/platform/analytics/financial/"))) as FinancialSummary;
}

export async function listAccountBalances(): Promise<AccountBalance[]> {
  const api = await serverApi("staff");
  const data = await unwrap(api.GET("/api/v1/ledger/accounts/balances/", { params: { query: { page: 1 } } }));
  return asArray<AccountBalance>(data);
}

export async function listReconciliations(): Promise<ReconciliationRun[]> {
  const api = await serverApi("staff");
  const data = await unwrap(api.GET("/api/v1/finance/reconciliations/", { params: { query: { page: 1 } } }));
  return asArray<ReconciliationRun>(data);
}

export async function listJournal(query: JournalQuery = {}): Promise<Paginated<JournalEntry>> {
  const api = await serverApi("staff");
  return (await unwrap(
    api.GET("/api/v1/ledger/journal/", {
      params: { query: { ...query, source_type: query.source_type as SourceType | undefined } },
    }),
  )) as Paginated<JournalEntry>;
}

export async function listSettlements(page = 1): Promise<Paginated<Settlement>> {
  const api = await serverApi("staff");
  return (await unwrap(
    api.GET("/api/v1/finance/settlements/", { params: { query: { page } } }),
  )) as Paginated<Settlement>;
}

export async function getReconciliation(id: string): Promise<ReconciliationRun | null> {
  try {
    const api = await serverApi("staff");
    return (await unwrap(
      api.GET("/api/v1/finance/reconciliations/{id}/", { params: { path: { id } } }),
    )) as ReconciliationRun;
  } catch (error) {
    if (isApiError(error) && error.status === 404) return null;
    throw error;
  }
}
