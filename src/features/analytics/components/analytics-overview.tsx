import Link from "next/link";

import { LinkArrow } from "@/components/ui/link-arrow";
import { KpiCard, KpiGrid } from "@/components/ui";
import { cn } from "@/lib/cn";

import type { AnalyticsOverview } from "../overview";

const n = new Intl.NumberFormat("en-GH");
/** Blue ramp for funnel bars; the last (paid) step is green. */
const RAMP = ["bg-accent", "bg-accent/80", "bg-accent/60", "bg-accent/45"];

/** Analytics overview body (wireframe 35). */
export function AnalyticsOverviewView({ data }: { data: AnalyticsOverview }) {
  const top = data.funnel[0]?.count ?? 0;
  const maxUnits = data.topCategories[0]?.units ?? 0;

  return (
    <>
      <KpiGrid>
        {data.kpis.map((k) => {
          const card = (
            <KpiCard
              label={k.label}
              value={k.value}
              tone={k.tone === "good" ? "good" : "ink"}
              sub={k.sub}
              subTone={k.subTone === "good" ? "good" : k.subTone === "bad" ? "bad" : "muted"}
              className={k.href ? "h-full transition-colors group-hover:border-accent/40" : "h-full"}
            />
          );
          return k.href ? (
            <Link key={k.label} href={k.href} className="group">
              {card}
            </Link>
          ) : (
            <div key={k.label}>{card}</div>
          );
        })}
      </KpiGrid>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="rounded-card border border-border-card bg-surface p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="font-bold text-title text-ink">Commitment funnel</h2>
            <Link href="/ops/analytics/conversion" className="text-body text-accent hover:underline">
              Details<LinkArrow />
            </Link>
          </div>
          {data.funnel.length === 0 ? (
            <p className="py-6 text-center text-body text-secondary-text">The funnel report isn’t answering yet.</p>
          ) : (
            <ol className="flex flex-col gap-3">
              {data.funnel.map((step, i) => {
                const last = i === data.funnel.length - 1;
                const share = top ? step.count / top : 0;
                return (
                  <li key={step.label} className="flex flex-col gap-1">
                    <div className="flex items-baseline justify-between gap-3 text-body">
                      <span className="text-ink">{step.label}</span>
                      <span className="font-mono text-ink">
                        {n.format(step.count)}
                        {i > 0 ? ` · ${(share * 100).toFixed(1)}%` : ""}
                      </span>
                    </div>
                    <div className="h-5 w-full overflow-hidden rounded-[3px]" aria-hidden>
                      <div className={cn("h-full rounded-[3px]", last ? "bg-signal-good" : (RAMP[i] ?? "bg-accent/40"))} style={{ width: `${Math.max(1, share * 100)}%` }} />
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
          {data.funnelNote ? <p className="mt-4 text-caption text-secondary-text">{data.funnelNote}</p> : null}
        </section>

        <section className="rounded-card border border-border-card bg-surface p-4 sm:p-5">
          <h2 className="mb-3 font-bold text-title text-ink">Top categories by units</h2>
          {data.topCategories.length === 0 ? (
            <p className="text-body text-secondary-text">No committed units in this window.</p>
          ) : (
            <ol className="flex flex-col gap-2.5">
              {data.topCategories.map((c) => (
                <li key={c.name} className="flex flex-col gap-1">
                  <div className="flex items-baseline justify-between gap-3 text-body">
                    <span className="truncate text-ink">{c.name}</span>
                    <span className="font-mono text-ink">{n.format(c.units)}</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-progress-track" aria-hidden>
                    <div className="h-full rounded-full bg-accent" style={{ width: `${maxUnits ? (c.units / maxUnits) * 100 : 0}%` }} />
                  </div>
                </li>
              ))}
            </ol>
          )}
          <div className="mt-4 border-border-hairline border-t pt-4">
            <h3 className="mb-2 font-bold text-body text-ink">Failure reasons</h3>
            {data.failureReasons === null ? (
              <p className="text-caption text-secondary-text">Failed campaigns don’t record a reason yet.</p>
            ) : data.failureReasons.length === 0 ? (
              <p className="text-caption text-secondary-text">No failed campaigns in this window.</p>
            ) : (
              <dl className="flex flex-col gap-2 text-body">
                {data.failureReasons.map((r) => (
                  <div key={r.label} className="flex justify-between gap-3">
                    <dt className="text-secondary-text">{r.label}</dt>
                    <dd className="font-mono text-ink">{r.count}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
