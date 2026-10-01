import { Plus } from "lucide-react";
import Link from "next/link";

import { Card, CardBody, CardHeader, Stat } from "@/components/ui";
import { buttonVariants } from "@/components/ui/variants";
import { can } from "@/features/auth/permissions";
import { requireStaffMe } from "@/features/auth/staff-session";
import { getCampaignFacets, getCampaignSummary, listCampaigns } from "@/features/ops-campaigns/queries";
import { BOARD_TABS, boardQuery, exportHref, parseBoardTab, tabCounts, toBoardRow } from "@/features/ops-dashboard/build";
import { CampaignBoard } from "@/features/ops-dashboard/components/campaign-board";
import { Cedis, MetricStrip, type Metric } from "@/features/ops-dashboard/components/metric-strip";
import { TopRequests } from "@/features/ops-requests/components/top-requests";
import { getFinancialSummary } from "@/features/ops-ledger/queries";
import { OpsPageBar, PageBarTitle } from "@/features/ops/components/page-bar";
import { getOperations } from "@/features/platform/queries";
import { formatCompactAmount } from "@/lib/format/money";

export const metadata = { title: "Campaign dashboard" };
export const dynamic = "force-dynamic";

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * /ops - the campaign dashboard.
 *
 * Data (three calls, all gated on campaigns:view):
 *   GET campaigns/facets/                       → tab counts, category filter options
 *   GET campaigns/summary/                      → Live · Near MOQ · Closing in 24h · Funds held · Refund liability
 *                                                 (money figures null without ledger_finance:view → "-")
 *   GET campaigns/?status__in=…&ordering=…      → the current tab, one page (rows carry held_ghs + current_tier)
 * The CSV button links to GET platform/export/campaigns/ for the same tab and category.
 */
export default async function OpsDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const me = await requireStaffMe();
  const showCamp = can(me, "campaigns", "view");
  const showFin = can(me, "ledger_finance", "view");
  const canCreate = can(me, "campaigns", "edit");

  if (!showCamp) return <NoCampaignAccess showFin={showFin} showOps={can(me, "orders_customers", "view")} />;

  const sp = await searchParams;
  const tab = parseBoardTab(first(sp.tab));
  const category = first(sp.category) || undefined;
  const pageParam = Number.parseInt(first(sp.page) ?? "1", 10);
  const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;
  const now = new Date();

  const tabDef = BOARD_TABS.find((t) => t.value === tab) ?? BOARD_TABS[0]!;
  const singleStatus = tabDef.statuses?.length === 1 ? tabDef.statuses[0] : undefined;

  const [facets, summary, tablePage] = await Promise.all([
    getCampaignFacets(),
    getCampaignSummary().catch(() => null),
    listCampaigns(boardQuery(tab, page, category)),
  ]);

  const counts = tabCounts(facets);
  const rows = tablePage.results.map((c) => toBoardRow(c, now));
  const unavailable = summary ? undefined : "Couldn't load the summary. Reload to try again.";
  // The two money figures come back null without ledger_finance:view; the counts always show.
  const money = (label: string, amount: string | null | undefined): Metric => ({
    label,
    value: amount != null ? <Cedis>{formatCompactAmount(amount)}</Cedis> : "-",
    hint: !summary ? unavailable : amount == null ? "Needs Ledger & finance access" : undefined,
  });

  const metrics: Metric[] = [
    { label: "Live campaigns", value: summary?.live ?? "-", hint: unavailable },
    { label: "Near MOQ (>80%)", value: summary?.near_moq ?? "-", tone: "good", hint: unavailable },
    { label: "Closing in 24h", value: summary?.closing_24h ?? "-", tone: "warn", hint: unavailable },
    money("Funds held", summary?.funds_held_ghs),
    { ...money("Refund liability", summary?.refund_liability_ghs), tone: "bad" },
  ];

  const pagerHref = (p: number) => {
    const q = new URLSearchParams();
    if (tab !== "all") q.set("tab", tab);
    if (category) q.set("category", category);
    q.set("page", String(p));
    return `/ops?${q.toString()}`;
  };
  const listHref = `/ops/campaigns${singleStatus ? `?status=${singleStatus}` : ""}`;
  const hasPrev = page > 1;
  const hasNext = Boolean(tablePage.next);

  return (
    <div className="flex flex-col gap-3">
      <OpsPageBar
        title={<PageBarTitle title="Campaign dashboard" />}
        actions={
          canCreate ? (
            <Link href="/ops/campaigns/new" className={buttonVariants({ size: "desktop", className: "h-[30px] px-3.5" })}>
              <Plus className="size-3.5 sm:hidden" aria-hidden />
              <span className="sr-only sm:not-sr-only">+ New campaign</span>
            </Link>
          ) : null
        }
      />

      <MetricStrip metrics={metrics} />

      <CampaignBoard
        tabs={BOARD_TABS.map((t) => ({ value: t.value, label: t.label, count: counts[t.value] }))}
        tab={tab}
        rows={rows}
        categories={facets.category ?? []}
        category={category}
        exportHref={rows.length > 0 ? exportHref(tab, category) : undefined}
        footer={
          hasPrev || hasNext ? (
            <div className="flex items-center justify-between gap-3 text-caption text-secondary-text">
              <span>Page {page}</span>
              <div className="flex items-center gap-3">
                {hasPrev ? <Link href={pagerHref(page - 1)} scroll={false} className="font-medium text-accent hover:underline">Previous</Link> : null}
                {hasNext ? <Link href={pagerHref(page + 1)} scroll={false} className="font-medium text-accent hover:underline">Next</Link> : null}
                <Link href={listHref} className="font-medium text-accent hover:underline">Open in Campaigns</Link>
              </div>
            </div>
          ) : null
        }
      />

      <TopRequests />
    </div>
  );
}

/** Roles without campaign access keep the previous operations/finance overview. */
async function NoCampaignAccess({ showFin, showOps }: { showFin: boolean; showOps: boolean }) {
  const [fin, ops] = await Promise.all([
    showFin ? getFinancialSummary().catch(() => null) : Promise.resolve(null),
    showOps ? getOperations().catch(() => null) : Promise.resolve(null),
  ]);
  return (
    <div className="flex flex-col gap-3">
      <OpsPageBar title={<PageBarTitle title="Dashboard" />} />
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {fin ? (
          <>
            <Stat label="Funds held" value={`₵ ${formatCompactAmount(fin.escrow_held)}`} />
            <Stat label="Refund liability" value={`₵ ${formatCompactAmount(fin.refund_liability)}`} />
          </>
        ) : null}
        {ops ? (
          <>
            <Stat label="Open refunds" value={ops.open_refunds} />
            <Stat label="Shipments in transit" value={ops.shipments_in_transit} />
          </>
        ) : null}
      </div>
      {!fin && !ops ? (
        <Card>
          <CardHeader title="Nothing to show yet" />
          <CardBody className="text-body text-secondary-text">
            Your role doesn&apos;t include campaigns, finance or orders. Use the menu to open the areas you work in.
          </CardBody>
        </Card>
      ) : null}
    </div>
  );
}
