import Link from "next/link";

import { Panel } from "@/features/account/components/ui";
import { fetchRefunds } from "@/features/account/server";
import { dayMonth } from "@/features/shop/campaign-math";
import { Chip } from "@/features/shop/components/campaign-ui";
import { EmptyNote } from "@/features/shop/components/empty-note";
import { MobileBar } from "@/features/shop/components/mobile-bar";
import { cn } from "@/lib/cn";

export const dynamic = "force-dynamic";
export const metadata = { title: "Refunds" };

const STATUS = {
  queued: { label: "Queued", tone: "warn" },
  processing: { label: "Processing", tone: "warn" },
  completed: { label: "Refunded", tone: "good" },
  failed: { label: "Needs attention", tone: "bad" },
} as const;

export default async function RefundsPage() {
  const refunds = await fetchRefunds();
  return (
    <>
      <MobileBar title="Refunds" backHref="/account" />
      <h1 className="mb-4 hidden font-bold text-heading text-ink lg:block">Refunds</h1>
      {refunds.length === 0 ? (
        <EmptyNote title="No refunds" body="If a group misses its target or you cancel, the refund shows here - it always goes back to the method you paid with." />
      ) : (
        <Panel className="p-0 lg:p-0">
          <ul>
            {refunds.map((r, i) => {
              const s = STATUS[r.status] ?? STATUS.queued;
              return (
                <li
                  key={r.id}
                  id={`refund-${r.id}`}
                  // Opened from a notification (#refund-<id>): scroll clear of the header and highlight it.
                  className={cn("scroll-mt-24 transition-colors target:bg-accent/10", i > 0 && "border-border-hairline border-t")}
                >
                  {/* A failed refund goes straight to the fix; the rest open their order. */}
                  <Link href={r.status === "failed" ? `/account/refunds/${r.id}/destination` : `/orders/${r.order}`} className="flex items-start justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-background-modal lg:px-5">
                    <div className="min-w-0">
                      <p className="truncate font-bold text-body text-ink">{r.campaign_title}</p>
                      <p className="font-mono text-caption text-secondary-text">
                        {[r.code, r.order_code, r.destination_masked ? `to ${r.destination_provider ?? ""} ${r.destination_masked}`.replace("  ", " ") : null, r.status === "completed" && r.completed_at ? `sent ${dayMonth(r.completed_at)}` : r.sla_due_at ? `expected by ${dayMonth(r.sla_due_at)}` : null].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="font-bold font-mono text-body text-ink">₵{Number(r.amount).toLocaleString("en-GH")}</span>
                      <Chip tone={s.tone}>{s.label}</Chip>
                      {r.status === "failed" ? <span className="font-semibold text-accent text-caption">Fix it</span> : null}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}
    </>
  );
}
