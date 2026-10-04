import Link from "next/link";

import { LinkArrow } from "@/components/ui/link-arrow";
import { KpiCard, KpiGrid, LinkTabs, PageHeader, PageLinks, PagePanel } from "@/components/ui";
import { can, canMoveMoney } from "@/features/auth/permissions";
import { getFinancialSummary } from "@/features/ops-ledger/queries";
import { MoneyActions } from "@/features/ops-money/components/money-actions";
import { MoneyControls } from "@/features/ops-money/components/money-controls";
import { RefundHeaderActions } from "@/features/ops-money/components/refund-header-actions";
import { RefundsTable } from "@/features/ops-money/components/refunds-table";
import { TransferTable } from "@/features/ops-money/components/transfer-table";
import { getRefundSummary, listAllRefunds, listRefunds, listTransfers } from "@/features/ops-money/queries";
import type { RefundStatus, TransferStatus } from "@/features/ops-money/types";
import { guardArea } from "@/features/ops/guard";
import { formatPesewasWhole, toPesewas } from "@/lib/format/money";

export const metadata = { title: "Refunds" };
export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;
const STATUSES: RefundStatus[] = ["queued", "processing", "completed", "failed"];
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const cedi = (amount: string | null) => (amount === null ? "₵ -" : `₵ ${formatPesewasWhole(toPesewas(amount))}`);

/**
 * Refund management (wireframe 22): four status cards, status tabs, the queue
 * table and the payout batch. Failed rows open the resolve dialog.
 * Data: GET finance/refunds/ (per status) · GET finance/refunds/summary/
 * (proposed; assembled from the lists meanwhile) · GET platform/analytics/
 * financial/ (net float, for "Balance after" - ledger_finance only).
 */
export default async function RefundsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const me = await guardArea("refunds_payouts");
  const sp = await searchParams;
  const canMoney = canMoveMoney(me);
  const pageParam = Number.parseInt(first(sp.page) ?? "1", 10);
  const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;

  // Transfers & sweeps - the owner-sweep view, kept off the main design.
  if (first(sp.tab) === "transfers") {
    const status = first(sp.status);
    const data = await listTransfers({ page, ...(status ? { status: status as TransferStatus } : {}) });
    return (
      <div className="flex flex-col gap-5">
        <Link href="/ops/money" className="text-caption text-secondary-text hover:text-ink">
          <LinkArrow back />Refunds
        </Link>
        <PageHeader title="Transfers & sweeps" actions={<MoneyActions tab="transfers" canMoney={canMoney} />} />
        <MoneyControls tab="transfers" />
        <TransferTable transfers={data.results} />
        <PageLinks
          page={page}
          totalPages={Math.max(1, Math.ceil(data.count / PAGE_SIZE))}
          hrefFor={(p) => `/ops/money?tab=transfers${status ? `&status=${status}` : ""}&page=${p}`}
        />
      </div>
    );
  }

  const raw = first(sp.status);
  const status: RefundStatus = raw && STATUSES.includes(raw as RefundStatus) ? (raw as RefundStatus) : "queued";

  const [summary, list, queued, financial] = await Promise.all([
    getRefundSummary(),
    listRefunds({ status, page }),
    canMoney ? listAllRefunds("queued").catch(() => ({ rows: [], complete: true })) : Promise.resolve({ rows: [], complete: true }),
    can(me, "ledger_finance", "view") ? getFinancialSummary().catch(() => null) : Promise.resolve(null),
  ]);

  const netFloat = financial
    ? ((toPesewas(financial.cash_paystack) + toPesewas(financial.cash_holding)) / 100).toFixed(2)
    : null;
  const hrefFor = (s: string, p?: number) => `/ops/money?status=${s}${p && p > 1 ? `&page=${p}` : ""}`;
  const totalPages = Math.max(1, Math.ceil(list.count / PAGE_SIZE));

  return (
    <PagePanel
      title="Refunds"
      actions={
        <RefundHeaderActions
          queued={queued.rows}
          queuedCount={summary.queued.count}
          canMoney={canMoney}
          canReconcile={can(me, "ledger_finance", "view")}
          netFloat={netFloat}
        />
      }
    >
      <KpiGrid>
        <KpiCard size="md" label="Queued" value={summary.queued.count} tone="warn" sub={cedi(summary.queued.amount)} />
        <KpiCard size="md" label="Processing" value={summary.processing.count} tone="info" sub={cedi(summary.processing.amount)} />
        <KpiCard size="md" label="Completed (30d)" value={summary.completed_30d.count} tone="good" sub={cedi(summary.completed_30d.amount)} />
        <KpiCard
          size="md"
          label="Failed - needs action"
          value={summary.failed.count}
          tone="bad"
          sub={cedi(summary.failed.amount)}
          emphasis={summary.failed.count > 0 ? "bad" : undefined}
        />
      </KpiGrid>

      <div className="flex items-end justify-between gap-3">
        <LinkTabs
          label="Refund status"
          className="flex-1"
          active={status}
          hrefFor={(s) => hrefFor(s)}
          tabs={[
            { value: "queued", label: "Queued", count: summary.queued.count },
            { value: "processing", label: "Processing", count: summary.processing.count },
            { value: "completed", label: "Completed", count: summary.completed_30d.count },
            { value: "failed", label: "Failed", count: summary.failed.count, tone: "bad" },
          ]}
        />
        <Link href="/ops/money?tab=transfers" className="hidden shrink-0 pb-2.5 text-body text-accent hover:underline sm:inline">
          Transfers &amp; sweeps
        </Link>
      </div>

      <RefundsTable
        refunds={list.results}
        selectable={status === "queued" && canMoney}
        canMoney={canMoney}
        viewKey={`${status}-${page}`}
      />

      {list.count > PAGE_SIZE ? (
        <div className="flex items-center justify-between gap-3 px-1">
          <span className="font-mono text-caption text-secondary-text">
            Showing {list.results.length} of {list.count}
          </span>
          <PageLinks page={page} totalPages={totalPages} hrefFor={(p) => hrefFor(status, p)} />
        </div>
      ) : null}
    </PagePanel>
  );
}
