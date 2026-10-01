import { format } from "date-fns";
import Link from "next/link";
import type { ReactNode } from "react";

import { PageLinks, PagePanel } from "@/components/ui";
import { can, canMoveMoney } from "@/features/auth/permissions";
import { getCashDay } from "@/features/ops-ledger/cash-ledger";
import { ExportLedgerButton, TransactionLedger } from "@/features/ops-ledger/components/transaction-ledger";
import { FinancialDashboardView } from "@/features/ops-ledger/components/financial-dashboard";
import { JournalBrowser } from "@/features/ops-ledger/components/journal-browser";
import { DayPicker, MonthPicker } from "@/features/ops-ledger/components/period-picker";
import { PostFees } from "@/features/ops-ledger/components/post-fees";
import { SettlementsPanel } from "@/features/ops-ledger/components/settlements-panel";
import { TrialBalance } from "@/features/ops-ledger/components/trial-balance";
import { getFinancialDashboard, monthOptions } from "@/features/ops-ledger/dashboard";
import { listAccountBalances, listJournal, listSettlements } from "@/features/ops-ledger/queries";
import type { JournalQuery } from "@/features/ops-ledger/types";
import { guardArea } from "@/features/ops/guard";
import { cn } from "@/lib/cn";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

type View = "overview" | "journal" | "entries" | "accounts" | "settlements";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const tab = first((await searchParams).tab);
  return { title: tab === "journal" ? "Transaction ledger" : tab ? "Ledger" : "Financial dashboard" };
}

const MORE: { view: View; label: string; href: string }[] = [
  { view: "overview", label: "Financial dashboard", href: "/ops/ledger" },
  { view: "journal", label: "Transaction ledger", href: "/ops/ledger?tab=journal" },
  { view: "entries", label: "Journal entries", href: "/ops/ledger?tab=entries" },
  { view: "accounts", label: "Trial balance", href: "/ops/ledger?tab=accounts" },
  { view: "settlements", label: "Settlements", href: "/ops/ledger?tab=settlements" },
];

function MoreViews({ current }: { current: View }) {
  return (
    <nav aria-label="Ledger views" className="flex flex-wrap gap-x-4 gap-y-1 px-1 text-body">
      {MORE.map((m) => (
        <Link
          key={m.view}
          href={m.href}
          aria-current={m.view === current ? "page" : undefined}
          className={cn(m.view === current ? "font-semibold text-ink" : "text-accent hover:underline")}
        >
          {m.label}
        </Link>
      ))}
      <Link href="/ops/ledger/reconciliations" className="text-accent hover:underline">
        Reconciliation
      </Link>
    </nav>
  );
}

/**
 * /ops/ledger - the finance views.
 *  - default: Financial dashboard (wireframe 26), ?month=YYYY-MM
 *  - ?tab=journal: Transaction ledger (wireframe 25), ?date=YYYY-MM-DD
 *  - ?tab=entries / accounts / settlements: the double-entry views for accountants
 * `?tab=journal&search=` (older links) lands on journal entries, which is searchable.
 */
export default async function LedgerPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const me = await guardArea("ledger_finance");
  const sp = await searchParams;
  const now = new Date();
  const rawTab = first(sp.tab);
  const search = first(sp.search);
  const view: View =
    rawTab === "journal" ? (search ? "entries" : "journal") : rawTab === "entries" || rawTab === "accounts" || rawTab === "settlements" ? rawTab : "overview";
  const pageParam = Number.parseInt(first(sp.page) ?? "1", 10);
  const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;

  if (view === "overview") {
    const data = await getFinancialDashboard(first(sp.month), now);
    return (
      <div className="flex flex-col gap-3">
        <PagePanel title="Financial dashboard" actions={<MonthPicker value={data.month} options={monthOptions(now)} />}>
          <FinancialDashboardView data={data} />
        </PagePanel>
        <MoreViews current={view} />
      </div>
    );
  }

  if (view === "journal") {
    const today = format(now, "yyyy-MM-dd");
    const rawDate = first(sp.date);
    const date = rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate) && rawDate <= today ? rawDate : today;
    const day = await getCashDay(date, now);
    return (
      <div className="flex flex-col gap-3">
        <PagePanel
          title="Transaction ledger"
          description="Every movement in and out of the holding account"
          actions={
            <>
              <DayPicker value={date} max={today} />
              <ExportLedgerButton day={day} />
            </>
          }
        >
          <TransactionLedger day={day} isToday={date === today} />
        </PagePanel>
        <MoreViews current={view} />
      </div>
    );
  }

  let title = "Journal entries";
  let body: ReactNode;
  let pager: ReactNode = null;

  if (view === "entries") {
    const query: JournalQuery = {
      page,
      ...(search ? { search } : {}),
      ...(first(sp.source_type) ? { source_type: first(sp.source_type) } : {}),
      ...(first(sp.posted_from) ? { posted_from: first(sp.posted_from) } : {}),
      ...(first(sp.posted_to) ? { posted_to: first(sp.posted_to) } : {}),
    };
    const data = await listJournal(query);
    body = <JournalBrowser entries={data.results} />;
    pager = (
      <PageLinks
        page={page}
        totalPages={Math.max(1, Math.ceil(data.count / PAGE_SIZE))}
        hrefFor={(p) => {
          const q = new URLSearchParams({ tab: "entries" });
          for (const k of ["search", "source_type", "posted_from", "posted_to"]) {
            const v = first(sp[k]);
            if (v) q.set(k, v);
          }
          q.set("page", String(p));
          return `/ops/ledger?${q.toString()}`;
        }}
      />
    );
  } else if (view === "accounts") {
    title = "Trial balance";
    const balances = await listAccountBalances();
    body = (
      <div className="flex flex-col gap-3">
        {canMoveMoney(me) ? (
          <div className="flex justify-end">
            <PostFees canMoney />
          </div>
        ) : null}
        <TrialBalance balances={balances} />
      </div>
    );
  } else {
    title = "Settlements";
    const data = await listSettlements(page);
    body = <SettlementsPanel items={data.results} canEdit={can(me, "ledger_finance", "edit")} />;
    pager = (
      <PageLinks
        page={page}
        totalPages={Math.max(1, Math.ceil(data.count / PAGE_SIZE))}
        hrefFor={(p) => `/ops/ledger?tab=settlements&page=${p}`}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <PagePanel title={title}>
        {body}
        {pager}
      </PagePanel>
      <MoreViews current={view} />
    </div>
  );
}
