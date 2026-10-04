import Link from "next/link";
import { notFound } from "next/navigation";

import { LinkArrow } from "@/components/ui/link-arrow";
import { PagePanel } from "@/components/ui";
import { buttonVariants } from "@/components/ui/variants";
import { FunnelReportView } from "@/features/analytics/components/funnel-report-view";
import { SegmentFilters } from "@/features/analytics/components/report-controls";
import { ScheduleReportDialog } from "@/features/analytics/components/schedule-report-dialog";
import { getFunnelReport, type ReportSegment } from "@/features/analytics/queries";
import type { FunnelReport, ReportSlug } from "@/features/analytics/types";
import { guardArea } from "@/features/ops/guard";

export const dynamic = "force-dynamic";

const SLUGS: ReportSlug[] = ["conversion", "time-to-moq", "categories", "campaign-success", "refund-rate"];
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const COMPARE: Record<string, string> = { previous: "last 30d", last_year: "last year", none: "-" };
const REPORT_TITLES: Record<ReportSlug, string> = {
  conversion: "View → join conversion",
  "time-to-moq": "Time to MOQ",
  categories: "Top categories",
  "campaign-success": "Campaign success",
  "refund-rate": "Refund rate",
};

/**
 * Report drill-down (wireframe 36, "View → join conversion"). Segment
 * selects (channel, device, new vs repeat, compare) travel as URL params to
 * the report endpoint.
 */
export default async function OpsReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ report: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await guardArea("ledger_finance", "view");
  const { report } = await params;
  if (!SLUGS.includes(report as ReportSlug)) notFound();
  const sp = await searchParams;
  const window = first(sp.window) ?? "30d";
  const segment: ReportSegment = {
    channel: first(sp.channel),
    device: first(sp.device),
    buyer: first(sp.buyer),
    compare: first(sp.compare),
  };

  let data: FunnelReport | null = null;
  let failure: string | null = null;
  try {
    data = await getFunnelReport(report as ReportSlug, window, segment);
  } catch (error) {
    failure = error instanceof Error ? error.message : "request failed";
  }

  // The slug is valid but the report endpoint didn't answer - say so instead of a bare 404.
  if (!data) {
    return (
      <div className="flex flex-col gap-3">
        <Link href="/ops/analytics" className="px-1 text-caption text-secondary-text hover:text-ink">
          <LinkArrow back />Analytics
        </Link>
        <PagePanel title={REPORT_TITLES[report as ReportSlug]}>
          <div className="rounded-card border border-border-card bg-surface px-5 py-8 text-center">
            <p className="font-semibold text-body-lg text-ink">This report isn’t available yet</p>
            <p className="mt-1 text-body text-secondary-text">
              The reporting service didn’t return it ({failure}). The page fills in as soon as{" "}
              <code className="font-mono text-caption">GET /api/v1/ops/reports/{report}/</code> is live.
            </p>
          </div>
        </PagePanel>
      </div>
    );
  }

  const exportQuery = new URLSearchParams({ window });
  for (const [k, v] of Object.entries(segment)) if (v) exportQuery.set(k, v);
  const segmentNote = [segment.channel, segment.device, segment.buyer].filter(Boolean).join(" · ");

  return (
    <div className="flex flex-col gap-3">
      <Link href="/ops/analytics" className="px-1 text-caption text-secondary-text hover:text-ink">
        <LinkArrow back />Analytics
      </Link>
      <PagePanel
        title={data.slug === "conversion" ? REPORT_TITLES.conversion : data.title}
        description={`${data.window} · ${segmentNote || "all categories"} · ${data.campaigns} campaigns`}
        actions={
          <>
            <a href="#segment" className={buttonVariants({ intent: "ghost", size: "desktop", className: "flex-1 sm:flex-none" })}>
              Change filters
            </a>
            <a href={`/api/v1/ops/reports/${data.slug}/export/?${exportQuery.toString()}`} className={buttonVariants({ intent: "ghost", size: "desktop", className: "flex-1 sm:flex-none" })}>
              Export CSV
            </a>
            <ScheduleReportDialog slug={data.slug} title={data.title} window={data.window} />
          </>
        }
      >
        <FunnelReportView report={data} compareLabel={COMPARE[segment.compare ?? "previous"] ?? "last 30d"} />
        <SegmentFilters />
      </PagePanel>
    </div>
  );
}
