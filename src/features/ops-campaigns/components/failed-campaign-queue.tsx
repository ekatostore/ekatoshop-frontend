"use client";

import { format, parseISO } from "date-fns";
import { TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Dialog } from "@/components/ui";
import { buttonVariants } from "@/components/ui/variants";
import { REFUND_SLA_DAYS } from "@/features/ops-money/format";
import { cn } from "@/lib/cn";
import { formatPesewasWhole, formatWhole, toPesewas } from "@/lib/format/money";

import { failAndRefund } from "../actions";
import type { FailedCandidate } from "../failed";
import { shortCode } from "../metrics";

const count = new Intl.NumberFormat("en-GH");

function pct(committed: number, moq: number): string {
  if (moq <= 0) return "0%";
  const v = (committed / moq) * 100;
  return `${Number.isInteger(Math.round(v * 10) / 10) ? Math.round(v) : v.toFixed(1)}%`;
}

type Pending = { ids: string[]; buyers: number; amount: number; label: string } | null;

/**
 * Failed campaign queue (wireframe 21). Campaigns that closed short of MOQ
 * and still hold money. "Confirm N refunds" queues a refund for every held
 * order (POST finance/campaigns/{id}/fail-and-refund/ - money movement);
 * "Relaunch instead" opens a pre-filled new campaign.
 */
export function FailedCampaignQueue({ rows, canMoney }: { rows: FailedCandidate[]; canMoney: boolean }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState<Pending>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, startTransition] = useTransition();

  const owed = rows.reduce((n, r) => n + toPesewas(r.campaign.held_ghs), 0);
  const buyers = rows.reduce((n, r) => n + r.campaign.participants_count, 0);
  const late = rows.filter((r) => r.day >= REFUND_SLA_DAYS - 1).length;
  const lateDay = rows.reduce((d, r) => Math.max(d, r.day), 0);

  function run() {
    if (!confirm) return;
    setError(null);
    startTransition(async () => {
      let done = 0;
      let refunds = 0;
      const errors: string[] = [];
      for (const id of confirm.ids) {
        const res = await failAndRefund(id);
        if (res.ok) {
          done += 1;
          refunds += res.data.refunds;
        } else errors.push(res.error.detail);
      }
      if (errors.length > 0 && done === 0) {
        setError(errors[0] ?? "Nothing was confirmed.");
        return;
      }
      toast.success(`${refunds} refunds queued across ${done} campaign${done === 1 ? "" : "s"}`);
      if (errors.length > 0) toast.warning(`${errors.length} couldn't be confirmed: ${errors[0]}`);
      setConfirm(null);
      router.refresh();
    });
  }

  const all: Pending =
    rows.length > 0
      ? { ids: rows.map((r) => r.campaign.id), buyers, amount: owed, label: `${rows.length} campaigns` }
      : null;

  return (
    <section className="overflow-hidden rounded-card border border-border-card bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-3 border-border-hairline border-b px-4 py-4 sm:px-6">
        <div className="min-w-0">
          <h1 className="font-bold text-heading text-ink">Failed campaign queue</h1>
          <p className="text-body text-secondary-text">Auto-cancelled at deadline. Confirm to release refunds to buyers.</p>
        </div>
        {canMoney && rows.length > 0 ? (
          <Button intent="critical" size="desktop" className="w-full sm:w-auto" onClick={() => setConfirm(all)}>
            Confirm refunds for {rows.length} campaign{rows.length === 1 ? "" : "s"}
          </Button>
        ) : null}
      </header>

      <div className="flex flex-col gap-3 bg-background-desktop p-3 sm:p-6">
        {rows.length === 0 ? (
          <p className="rounded-card border border-border-card bg-surface px-5 py-8 text-center text-body text-secondary-text">
            No campaign is waiting on refunds. Campaigns that close short of MOQ appear here.
          </p>
        ) : (
          <div className="flex items-start gap-2 rounded-box border border-callout-error-border bg-callout-error px-4 py-3 text-body text-callout-error-fg">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p>
              {rows.length} campaign{rows.length === 1 ? "" : "s"} missed MOQ ·{" "}
              <strong className="font-mono">₵ {formatPesewasWhole(owed)}</strong> owed to {count.format(buyers)} buyers · policy
              target is {REFUND_SLA_DAYS} working days
              {late > 0 ? ` (${late} ${late === 1 ? "is" : "are"} on day ${Math.min(lateDay, REFUND_SLA_DAYS)})` : ""}
            </p>
          </div>
        )}

        {rows.map(({ campaign, day }) => {
          const urgent = day >= REFUND_SLA_DAYS - 1;
          const code = shortCode(campaign.code);
          const image = campaign.images[0]?.url;
          const n = campaign.participants_count;
          return (
            <article
              key={campaign.id}
              className={cn(
                "flex flex-col gap-4 rounded-card border border-border-card bg-surface p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5",
                urgent ? "border-callout-error-border" : "border-border-card",
              )}
            >
              <div className="flex min-w-0 flex-1 gap-4">
                {image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={image} alt="" className="size-12 shrink-0 rounded-box object-cover" />
                ) : (
                  <span className="size-12 shrink-0 rounded-box bg-hatch" aria-hidden />
                )}
                <div className="flex min-w-0 flex-col gap-1">
                  <Link href={`/ops/campaigns/${campaign.id}`} className="truncate font-bold text-title-lg text-ink hover:underline">
                    {campaign.product_title || campaign.title} · #{code}
                  </Link>
                  <p className="font-mono text-body text-signal-bad">
                    Closed {format(parseISO(campaign.deadline), "d MMM")} · {campaign.committed_units} / {campaign.moq_target} units (
                    {pct(campaign.committed_units, campaign.moq_target)})
                  </p>
                  <p className="flex flex-wrap gap-x-4 gap-y-0.5 text-caption text-secondary-text">
                    <span>
                      Buyers <strong className="font-mono text-ink">{n}</strong>
                    </span>
                    <span>
                      To refund <strong className="font-mono text-ink">₵ {formatWhole(campaign.held_ghs)}</strong>
                    </span>
                    <span>
                      Day{" "}
                      <strong className={cn("font-mono", urgent ? "text-signal-bad" : "text-signal-warn")}>
                        {Math.min(day, REFUND_SLA_DAYS)} of {REFUND_SLA_DAYS}
                      </strong>
                      {day > REFUND_SLA_DAYS ? <span className="text-signal-bad"> · overdue</span> : null}
                    </span>
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
                <Link
                  href={`/ops/campaigns/new?relaunch=${campaign.id}`}
                  className={buttonVariants({ intent: "ghost", size: "desktop" })}
                >
                  Relaunch instead
                </Link>
                {canMoney ? (
                  <Button
                    intent="critical"
                    size="desktop"
                    onClick={() =>
                      setConfirm({
                        ids: [campaign.id],
                        buyers: n,
                        amount: toPesewas(campaign.held_ghs),
                        label: `#${code}`,
                      })
                    }
                  >
                    Confirm {n} refund{n === 1 ? "" : "s"}
                  </Button>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>

      <Dialog
        open={confirm !== null}
        onClose={busy ? () => undefined : () => setConfirm(null)}
        hideClose
        title={confirm ? `Refund ${count.format(confirm.buyers)} buyers for ${confirm.label}?` : ""}
        description="Each held order gets a refund in the queue, and the campaign is marked failed. This can't be undone."
        footer={
          <>
            <Button intent="ghost" size="desktop" disabled={busy} onClick={() => setConfirm(null)}>
              Cancel
            </Button>
            <Button intent="critical" size="desktop" loading={busy} onClick={run}>
              Queue ₵{confirm ? formatPesewasWhole(confirm.amount) : "0"} in refunds
            </Button>
          </>
        }
      >
        {error ? <Callout tone="error">{error}</Callout> : (
          <p className="text-body text-secondary-text">
            Refunds are paid from the Refunds screen, in the next payout batch.
          </p>
        )}
      </Dialog>
    </section>
  );
}
