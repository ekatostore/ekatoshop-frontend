import type { ReactNode } from "react";

import { KpiCard, KpiGrid } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatPesewasWhole } from "@/lib/format/money";

import type { FinancialDashboard } from "../dashboard";
import { HeldReleasedChart } from "./held-released-chart";

const cedi = (p: number) => `₵ ${formatPesewasWhole(p)}`;
const count = new Intl.NumberFormat("en-GH");
const plural = (n: number, one: string, many = `${one}s`) => `${count.format(n)} ${n === 1 ? one : many}`;

/** Card with a title and label/value rows - "Held by campaign risk", "Margin (MTD)". */
function RowsCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-card border border-border-card bg-surface p-4 sm:p-5">
      <h2 className="mb-2 font-bold text-title text-ink">{title}</h2>
      <dl className="text-body">{children}</dl>
    </section>
  );
}

function Row({ label, value, labelClass, valueClass }: { label: string; value: string; labelClass?: string; valueClass?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-border-hairline border-b py-2.5 last:border-0">
      <dt className={cn("text-secondary-text", labelClass)}>{label}</dt>
      <dd className={cn("font-bold font-mono text-ink", valueClass)}>{value}</dd>
    </div>
  );
}

/**
 * Financial dashboard (wireframe 26): held, released, refund liability and
 * float; held vs released over 8 weeks; held money by MOQ risk; month margin.
 */
export function FinancialDashboardView({ data }: { data: FinancialDashboard }) {
  const cover = data.coverRatio;
  const coverOk = cover === null || cover >= 1.05;
  const period = data.isCurrentMonth ? "MTD" : data.monthLabel;

  return (
    <>
      <KpiGrid>
        <KpiCard
          label="Revenue held (open campaigns)"
          value={cedi(data.held)}
          tone="held"
          sub={
            data.heldCampaigns !== null
              ? [plural(data.heldCampaigns, "campaign"), data.heldOrders !== null ? plural(data.heldOrders, "order") : null]
                  .filter(Boolean)
                  .join(" · ")
              : undefined
          }
        />
        <KpiCard
          label={`Revenue released (${period})`}
          value={cedi(data.releasedMtd)}
          tone="good"
          sub={data.moqHitMtd !== null ? `${plural(data.moqHitMtd, "campaign")} hit MOQ` : undefined}
        />
        <KpiCard
          label="Refund liability"
          value={cedi(data.refundLiability)}
          tone="bad"
          subTone="bad"
          emphasis={data.refundLiability > 0 ? "bad" : undefined}
          sub={[
            data.refundBuyers !== null ? plural(data.refundBuyers, "buyer") : null,
            data.failedCampaigns !== null ? `${plural(data.failedCampaigns, "failed campaign")}` : null,
          ]
            .filter(Boolean)
            .join(" · ") || undefined}
        />
        <KpiCard
          label="Net float in account"
          value={cedi(data.netFloat)}
          sub={cover === null ? "no liabilities" : `cover ratio ${cover.toFixed(2)}×`}
          subTone={coverOk ? "good" : "bad"}
          emphasis={coverOk ? undefined : "bad"}
        />
      </KpiGrid>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <HeldReleasedChart weeks={data.weeks} />
        <div className="grid content-start gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <RowsCard title="Held by campaign risk">
            {data.risk ? (
              <>
                <Row label="Above 80% of MOQ" value={cedi(data.risk.above80)} labelClass="text-signal-good" />
                <Row label="40–80%" value={cedi(data.risk.mid)} />
                <Row label="Below 40% - likely refund" value={cedi(data.risk.below40)} labelClass="text-signal-bad" />
              </>
            ) : (
              <p className="py-2 text-secondary-text">Campaign figures aren’t available to your role.</p>
            )}
          </RowsCard>
          <RowsCard title={`Margin (${period})`}>
            <Row label="Gross" value={cedi(data.margin.gross)} valueClass={data.margin.gross < 0 ? "text-signal-bad" : undefined} />
            <Row
              label="Freight + duty"
              value={data.margin.freightDuty === null ? "in landed cost" : `−${cedi(data.margin.freightDuty)}`}
              valueClass={data.margin.freightDuty === null ? "font-sans font-normal text-muted" : undefined}
            />
            <Row
              label="Net margin"
              value={data.margin.netPct === null ? "-" : `${data.margin.netPct.toFixed(1)}%`}
              valueClass={data.margin.netPct !== null && data.margin.netPct < 0 ? "text-signal-bad" : "text-signal-good"}
            />
          </RowsCard>
        </div>
      </div>
    </>
  );
}
