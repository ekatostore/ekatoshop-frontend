import { PagePanel } from "@/components/ui";
import { AnalyticsOverviewView } from "@/features/analytics/components/analytics-overview";
import { WindowPicker } from "@/features/analytics/components/report-controls";
import { ScheduleReportDialog } from "@/features/analytics/components/schedule-report-dialog";
import { getAnalyticsOverview, WINDOWS } from "@/features/analytics/overview";
import { guardArea } from "@/features/ops/guard";

export const metadata = { title: "Analytics" };
export const dynamic = "force-dynamic";

/** Analytics overview (wireframe 35). KPI cards open their drill-downs. */
export default async function OpsAnalyticsPage({ searchParams }: { searchParams: Promise<{ window?: string }> }) {
  await guardArea("ledger_finance", "view");
  const data = await getAnalyticsOverview((await searchParams).window);
  const label = WINDOWS.find((w) => w.value === data.window)?.label ?? data.window;

  return (
    <PagePanel
      title="Analytics"
      actions={
        <>
          <WindowPicker value={data.window} options={WINDOWS} />
          <ScheduleReportDialog slug="conversion" title="Campaign performance" window={label} triggerIntent="ghost" />
        </>
      }
    >
      <AnalyticsOverviewView data={data} />
    </PagePanel>
  );
}
