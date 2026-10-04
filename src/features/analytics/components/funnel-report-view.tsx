import { TriangleAlert } from "lucide-react";
import Link from "next/link";

import { LinkArrow } from "@/components/ui/link-arrow";
import { MobileRow, MobileRows } from "@/components/ui";
import { cn } from "@/lib/cn";

import type { FunnelReport } from "../types";

const pct = (value: number) => `${(value * 100).toFixed(1)}%`;
const n = new Intl.NumberFormat("en-GH");
const HEAD = "type-table-head whitespace-nowrap px-3 py-2.5 text-left";
/** Deepening blues down the funnel; the last (paid) step is a muted green. */
const BAR = ["bg-accent", "bg-accent/85", "bg-accent/75", "bg-accent/60"];

/**
 * Funnel drill-down (wireframe 36): every step's count and share, the step
 * losing the most buyers called out, drop-off vs the comparison window, and
 * conversion per campaign. The Segment card is rendered by the page.
 */
export function FunnelReportView({ report, compareLabel }: { report: FunnelReport; compareLabel: string }) {
  const top = report.steps[0]?.count ?? 0;
  const drops = report.steps.slice(1).map((step, i) => ({ step, from: report.steps[i]?.label ?? "" }));
  // Ranked reports (e.g. categories) send no step drops - skip the drop-off table then.
  const hasDrops = drops.some(({ step }) => step.drop !== undefined);

  return (
    <>
      <section className="rounded-card border border-border-card bg-surface p-4 sm:p-5">
        <h2 className="mb-4 font-bold text-title text-ink">Funnel</h2>
        <ol className="flex flex-col gap-3">
          {report.steps.map((step, i) => {
            const last = i === report.steps.length - 1;
            const share = top ? step.count / top : 0;
            return (
              <li key={step.label} className="grid grid-cols-[1fr_auto_auto] items-center gap-x-3 gap-y-1 text-body sm:grid-cols-[10rem_1fr_5.5rem_4.5rem]">
                <span className="truncate text-ink">{step.label}</span>
                <div className="col-span-3 row-start-2 h-5 overflow-hidden rounded-[3px] bg-progress-track sm:col-span-1 sm:row-start-auto" aria-hidden>
                  <div className={cn("h-full rounded-[3px]", last ? "bg-signal-good/60" : (BAR[i] ?? "bg-accent/50"))} style={{ width: `${Math.max(share * 100, 1)}%` }} />
                </div>
                <span className="text-right font-bold font-mono text-ink">{n.format(step.count)}</span>
                <span className="text-right font-mono text-secondary-text">{top ? pct(share) : "-"}</span>
              </li>
            );
          })}
        </ol>
        {report.biggest_drop ? (
          <div className="mt-4 flex items-start gap-2 rounded-box border border-callout-warn-border bg-callout-warn px-3.5 py-2.5 text-body text-callout-warn-fg">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p>
              {report.biggest_drop.label} {report.biggest_drop.note}
            </p>
          </div>
        ) : null}
      </section>

      <div className={cn("grid items-start gap-4", hasDrops && "lg:grid-cols-2")}>
        {hasDrops ? (
        <section className="rounded-card border border-border-card bg-surface p-4 sm:p-5">
          <h2 className="mb-3 font-bold text-title text-ink">Drop-off by step</h2>
          <div className="overflow-x-auto rounded-box border border-border-card">
            <table className="w-full min-w-[340px] border-collapse text-body">
              <thead className="border-border-hairline border-b bg-table-head">
                <tr>
                  <th className={`${HEAD} pl-3`}>Step</th>
                  <th className={HEAD}>Drop</th>
                  <th className={HEAD}>vs {compareLabel}</th>
                </tr>
              </thead>
              <tbody>
                {drops.map(({ step, from }) => (
                  <tr key={step.label} className="border-border-hairline border-b last:border-0">
                    <td className="px-3 py-2.5 text-ink">
                      {from.replace(/^(Opened |Started |Reached |Campaign )/i, "").replace(/^\w/, (c) => c.toUpperCase())} →{" "}
                      {step.label.replace(/^(Opened |Started |Reached )/i, "").toLowerCase()}
                    </td>
                    <td className="px-3 py-2.5 font-bold font-mono text-ink">{step.drop !== undefined ? pct(step.drop) : "-"}</td>
                    <td className={cn("px-3 py-2.5 font-bold font-mono", step.dropDelta ? (step.dropWorse ? "text-signal-bad" : "text-signal-good") : "text-muted")}>{step.dropDelta ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        ) : null}

        <section className="rounded-card border border-border-card bg-surface p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="font-bold text-title text-ink">Conversion by campaign</h2>
            <Link href={report.by_campaign[0] ? `/ops/campaigns/${report.by_campaign[0].id}` : "/ops/campaigns"} className="font-semibold text-accent text-body hover:underline">
              Open campaign<LinkArrow />
            </Link>
          </div>
          {report.by_campaign.length === 0 ? (
            <p className="text-body text-secondary-text">No campaigns in this window.</p>
          ) : (
            <>
              <div className="hidden overflow-x-auto rounded-box border border-border-card sm:block">
                <table className="w-full border-collapse text-body">
                  <thead className="border-border-hairline border-b bg-table-head">
                    <tr>
                      <th className={`${HEAD} pl-3`}>Campaign</th>
                      <th className={HEAD}>Paid</th>
                      <th className={HEAD}>Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.by_campaign.map((row) => (
                      <tr key={row.id} className="border-border-hairline border-b last:border-0 hover:bg-table-head">
                        <td className="px-3 py-2.5">
                          <Link href={`/ops/campaigns/${row.id}`} className="text-ink hover:underline">
                            {row.title} · #{row.reference.replace(/^CMP-/i, "")}
                          </Link>
                        </td>
                        <td className="px-3 py-2.5 font-bold font-mono text-ink">{n.format(row.paid)}</td>
                        <td className="px-3 py-2.5 font-bold font-mono text-ink">{pct(row.rate)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <MobileRows className="sm:hidden">
                {report.by_campaign.map((row) => (
                  <MobileRow key={row.id} href={`/ops/campaigns/${row.id}`} title={`${row.title} · #${row.reference.replace(/^CMP-/i, "")}`} trailing={pct(row.rate)} meta={`${n.format(row.paid)} paid`} />
                ))}
              </MobileRows>
            </>
          )}
        </section>
      </div>
    </>
  );
}
