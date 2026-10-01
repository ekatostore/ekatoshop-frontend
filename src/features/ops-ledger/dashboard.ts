import "server-only";

import { endOfMonth, format, getISOWeek, isAfter, parse, startOfISOWeek, startOfMonth, subMonths, subWeeks } from "date-fns";

import { listFailedCandidates } from "@/features/ops-campaigns/failed";
import { listCampaigns } from "@/features/ops-campaigns/queries";
import type { CampaignAdmin } from "@/features/ops-campaigns/types";
import { listPurchaseOrders } from "@/features/fulfilment/queries";
import { getOperationsSummary } from "@/features/ops-orders/queries";
import { rawServerJson } from "@/lib/api/raw-server";
import { serverApi, unwrap } from "@/lib/api/server";
import { toPesewas } from "@/lib/format/money";

import type { AccountBalance } from "./types";

/**
 * Financial dashboard model (wireframe 26), in integer pesewas.
 *
 * Proposed: GET platform/analytics/financial/?month=YYYY-MM returning this
 * shape directly (see docs/API-GAPS-FINANCE.md). Until then it's assembled:
 *  - ledger balances `as_of` month start/end and nine week boundaries
 *    (GET ledger/accounts/balances/?as_of=) for held, released, float, margin
 *    and the 8-week chart - flows come from debit/credit total deltas;
 *  - live/closing campaigns (held by MOQ risk, open campaign count);
 *  - orders awaiting MOQ, open refunds (platform/analytics/operations/);
 *  - POs issued this month (≈ campaigns that hit MOQ);
 *  - the failed-campaign queue (failed campaigns still owing refunds).
 * Each secondary figure fails soft to null.
 */

export interface DashboardWeek {
  label: string;
  held: number;
  released: number;
}

export interface FinancialDashboard {
  month: string;
  monthLabel: string;
  isCurrentMonth: boolean;
  held: number;
  heldCampaigns: number | null;
  heldOrders: number | null;
  releasedMtd: number;
  moqHitMtd: number | null;
  refundLiability: number;
  refundBuyers: number | null;
  failedCampaigns: number | null;
  netFloat: number;
  coverRatio: number | null;
  weeks: DashboardWeek[];
  risk: { above80: number; mid: number; below40: number } | null;
  margin: { revenue: number; cogs: number; gross: number; freightDuty: number | null; netPct: number | null };
}

export type Snapshot = Map<string, { debit: number; credit: number; balance: number }>;

/** Every ledger account's totals at an instant (GET ledger/accounts/balances/?as_of=), in pesewas. */
export async function snapshot(asOf: Date): Promise<Snapshot> {
  const api = await serverApi("staff");
  const data = await unwrap(
    api.GET("/api/v1/ledger/accounts/balances/", { params: { query: { as_of: asOf.toISOString() } } }),
  );
  const rows = (Array.isArray(data) ? data : ((data as { results?: AccountBalance[] })?.results ?? [])) as AccountBalance[];
  return new Map(
    rows.map((r) => [
      r.code,
      { debit: toPesewas(r.debit_total), credit: toPesewas(r.credit_total), balance: toPesewas(r.balance) },
    ]),
  );
}

export const get = (s: Snapshot, code: string) => s.get(code) ?? { debit: 0, credit: 0, balance: 0 };

/** Money that entered escrow between two snapshots (customer payments held). */
const heldIn = (a: Snapshot, b: Snapshot) => get(b, "2000").credit - get(a, "2000").credit;
/** Escrow that left for revenue (not for refunds) between two snapshots. */
const releasedOut = (a: Snapshot, b: Snapshot) =>
  get(b, "2000").debit - get(a, "2000").debit - (get(b, "2200").credit - get(a, "2200").credit);

async function liveCampaigns(): Promise<CampaignAdmin[]> {
  const rows: CampaignAdmin[] = [];
  for (let page = 1; page <= 4; page += 1) {
    const data = await listCampaigns({ status__in: ["live", "closing"], page });
    rows.push(...data.results);
    if (!data.next) break;
  }
  return rows;
}

async function posIssuedSince(start: Date, end: Date): Promise<number> {
  let n = 0;
  for (let page = 1; page <= 4; page += 1) {
    const data = await listPurchaseOrders({ page });
    for (const po of data.results) {
      const at = new Date(po.issued_at);
      if (at >= start && at <= end && po.campaign) n += 1;
    }
    const oldest = data.results[data.results.length - 1];
    if (!data.next || (oldest && new Date(oldest.issued_at) < start)) break;
  }
  return n;
}

/** `2026-09` → range; anything unparseable falls back to the current month. */
export function monthRange(month: string | undefined, now: Date = new Date()) {
  const parsed = month && /^\d{4}-\d{2}$/.test(month) ? parse(`${month}-01`, "yyyy-MM-dd", now) : now;
  const start = startOfMonth(parsed);
  const monthEnd = endOfMonth(parsed);
  const end = isAfter(monthEnd, now) ? now : monthEnd;
  return { start, end, key: format(start, "yyyy-MM"), label: format(start, "MMM yyyy"), isCurrent: !isAfter(now, monthEnd) };
}

export async function getFinancialDashboard(month?: string, now: Date = new Date()): Promise<FinancialDashboard> {
  const range = monthRange(month, now);
  const direct = await rawServerJson<FinancialDashboard>("staff", "/api/v1/platform/analytics/financial/", {
    query: { month: range.key, detail: "dashboard" },
  }).catch(() => null);
  if (direct && Array.isArray((direct as Partial<FinancialDashboard>).weeks)) return direct;

  // Nine ISO-week boundaries ending at the period end → eight weekly buckets.
  const lastWeekStart = startOfISOWeek(range.end);
  const boundaries = Array.from({ length: 8 }, (_, i) => subWeeks(lastWeekStart, 7 - i));
  const weekEdges = [...boundaries, range.end];

  const [startSnap, endSnap, ...weekSnaps] = await Promise.all([
    snapshot(range.start),
    snapshot(range.end),
    ...weekEdges.map((d) => snapshot(d)),
  ]);

  const [campaigns, ops, moqHit, failed] = await Promise.all([
    liveCampaigns().catch(() => null),
    getOperationsSummary(),
    posIssuedSince(range.start, range.end).catch(() => null),
    listFailedCandidates(now).catch(() => null),
  ]);

  const weeks: DashboardWeek[] = boundaries.map((from, i) => {
    const a = weekSnaps[i];
    const b = weekSnaps[i + 1];
    const label = i === boundaries.length - 1 && range.isCurrent ? `w${getISOWeek(from)} (now)` : `w${getISOWeek(from)}`;
    return a && b ? { label, held: Math.max(0, heldIn(a, b)), released: Math.max(0, releasedOut(a, b)) } : { label, held: 0, released: 0 };
  });

  const held = get(endSnap, "2000").balance;
  const refundLiability = get(endSnap, "2200").balance;
  const netFloat = get(endSnap, "1000").balance + get(endSnap, "1010").balance;
  const owed = held + refundLiability;

  const revenue = get(endSnap, "4000").credit - get(startSnap, "4000").credit;
  const cogs = get(endSnap, "5000").debit - get(startSnap, "5000").debit;
  const gross = revenue - cogs;

  const holding = campaigns?.filter((c) => toPesewas(c.held_ghs) > 0) ?? null;
  const risk = holding
    ? holding.reduce(
        (acc, c) => {
          const amount = toPesewas(c.held_ghs);
          if (c.progress >= 0.8) acc.above80 += amount;
          else if (c.progress >= 0.4) acc.mid += amount;
          else acc.below40 += amount;
          return acc;
        },
        { above80: 0, mid: 0, below40: 0 },
      )
    : null;

  return {
    month: range.key,
    monthLabel: range.label,
    isCurrentMonth: range.isCurrent,
    held,
    heldCampaigns: holding?.length ?? null,
    heldOrders: ops?.orders_by_status.awaiting_moq ?? null,
    releasedMtd: Math.max(0, releasedOut(startSnap, endSnap)),
    moqHitMtd: moqHit,
    refundLiability,
    refundBuyers: ops?.open_refunds ?? null,
    failedCampaigns: failed?.length ?? null,
    netFloat,
    coverRatio: owed > 0 ? netFloat / owed : null,
    weeks,
    risk,
    margin: { revenue, cogs, gross, freightDuty: null, netPct: revenue > 0 ? (gross / revenue) * 100 : null },
  };
}

/** Last 12 months for the period picker, newest first. */
export function monthOptions(now: Date = new Date()): { value: string; label: string }[] {
  return Array.from({ length: 12 }, (_, i) => {
    const d = subMonths(startOfMonth(now), i);
    return { value: format(d, "yyyy-MM"), label: format(d, "MMM yyyy") };
  });
}
