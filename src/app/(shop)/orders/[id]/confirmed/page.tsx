import { Check } from "lucide-react";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";

import { TrackOnce } from "@/components/analytics/track-once";
import { getPublicConfig } from "@/features/auth/public-info";
import { ConfirmingPoller } from "@/features/checkout/components/confirming-poller";
import { ghs, moqReached, unitsLeft, dayMonth, closesPhrase } from "@/features/shop/campaign-math";
import { CountUp, ProgressTicks } from "@/features/shop/components/campaign-ui";
import { TimeRemaining } from "@/features/shop/components/campaign-detail";
import { ShareSheet } from "@/features/shop/components/share-sheet";
import { fetchCampaign } from "@/features/shop/queries";
import { paidWith, type OrderPayment } from "@/features/checkout/checkout-flow";
import { fetchReferrals } from "@/features/account/queries";
import { getCustomerMe } from "@/features/shop/customer-session";
import { fetchOrder } from "@/features/orders/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "You’re in" };

type OrderExtras = {
  payment?: (OrderPayment & { paid_at?: string | null }) | null;
  can_cancel_until?: string | null;
  ship_to_summary?: string | null;
  estimated_delivery?: { from: string; to: string } | null;
};

const day = (iso: string) => dayMonth(iso);

/** "You're in the group buy" (design: order confirmation). */
export default async function ConfirmedPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = await fetchOrder(id);
  if (!order) notFound();
  const extras = order as typeof order & OrderExtras;
  const paid = order.escrow_state === "held" || order.escrow_state === "released";

  if (!paid) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center">
        <span aria-hidden className="eka-spin block size-12 rounded-full border-4 border-accent/15 border-t-accent" />
        <h1 className="font-bold text-heading text-ink">Confirming your payment…</h1>
        <p className="text-body text-secondary-text">This usually takes a few seconds. You can leave this page - we’ll text you when it’s confirmed.</p>
        <ConfirmingPoller />
        <Link href={`/orders/${order.id}`} className="mt-2 font-semibold text-accent text-body">Track this order</Link>
      </div>
    );
  }

  const [campaign, config, h, me, referrals] = await Promise.all([fetchCampaign(order.campaign), getPublicConfig(), headers(), getCustomerMe(), fetchReferrals().catch(() => null)]);
  const total = Number(order.total_amount);
  const code = order.code.startsWith("#") ? order.code : `#${order.code}`;
  const committed = campaign?.committed_units ?? 0;
  const target = campaign?.moq_target ?? 0;
  const left = campaign ? unitsLeft(campaign) : 0;
  const reached = campaign ? moqReached(campaign) : false;
  const pay = extras.payment;
  const paidLine = paidWith(pay);
  const cancelBy = extras.can_cancel_until ?? campaign?.deadline ?? null;
  const serverNow = new Date().toISOString();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host") ?? "ekatostore.com"}`;
  const shareUrl = campaign ? (/^\d+$/.test(campaign.code) ? `${origin}/c/${campaign.code}` : `${origin}/campaigns/${campaign.id}`) : origin;

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-3 pb-6">
      {/* Analytics: one "Order paid" per order (revenue in GHS; no buyer details). */}
      <TrackOnce id={`paid:${order.id}`} name="Order paid" data={{ revenue: total, currency: "GHS" }} />
      <div className="-mx-4 -mt-5 bg-nav px-6 pt-[calc(env(safe-area-inset-top)+2rem)] pb-7 text-center text-on-solid sm:mx-0 sm:mt-0 sm:rounded-card">
        <span className="eka-pop mx-auto grid size-16 place-items-center rounded-full bg-signal-good">
          <Check className="size-8" strokeWidth={3} aria-hidden />
        </span>
        <h1 className="mt-4 font-bold text-display lg:text-[1.4rem] lg:leading-[inherit]">You’re in the group buy</h1>
        <p className="mt-1 text-body-lg text-nav-fg">
          {ghs(total)} received and held. Order <span className="font-mono font-semibold text-on-solid">{code}</span>
        </p>
      </div>

      {campaign ? (
        <section aria-labelledby="progress-now" className="eka-rise flex flex-col gap-2.5 rounded-card border border-border-card bg-surface p-5" style={{ ["--i" as string]: 1 }}>
          <div className="flex items-center justify-between">
            <h2 id="progress-now" className="font-bold text-body text-ink">Campaign progress now</h2>
            <span className="font-mono font-semibold text-body text-signal-good">{Math.round((committed / Math.max(1, target)) * 100)}%</span>
          </div>
          <p className="flex items-baseline gap-2">
            <CountUp from={Math.max(0, committed - order.quantity)} to={committed} className="font-bold font-mono text-display-lg lg:text-[2.5rem] text-ink leading-none" />
            <span className="font-mono text-body-lg text-secondary-text">/ {target} units</span>
          </p>
          <ProgressTicks value={committed / Math.max(1, target)} highlightFrom={Math.max(0, committed - order.quantity) / Math.max(1, target)} tone="good" className="h-3.5" />
          <div className="flex justify-between font-mono text-body">
            <span className="font-semibold text-signal-good">{reached ? "MOQ reached!" : `${left} units to go`}</span>
            <span className="text-callout-warn-fg"><TimeRemaining deadline={campaign.deadline} serverNow={serverNow} /> left</span>
          </div>
          {!reached ? (
            <ShareSheet
              title={campaign.product_title || campaign.title}
              shareUrl={shareUrl}
              unitsToGo={left}
              priceLabel={`GHS ${Number(order.unit_price_locked).toLocaleString("en-GH")}`}
              closesLabel={closesPhrase(campaign.deadline, new Date())}
              refCode={me?.referral_code}
              campaignId={campaign.id}
              referral={referrals ? { joined: referrals.joined_count ?? referrals.referrals.length, credit: `₵ ${Math.round(Number(referrals.credit_earned)).toLocaleString("en-GH")}`, perReferral: config.referralCreditGhs ? `₵${config.referralCreditGhs}` : undefined } : undefined}
              trigger="button"
              className="mt-1 w-full"
            />
          ) : null}
        </section>
      ) : null}

      <section aria-labelledby="next" className="eka-rise rounded-card border border-border-card bg-surface p-5" style={{ ["--i" as string]: 2 }}>
        <h2 id="next" className="mb-2 font-bold text-body text-ink">What happens next</h2>
        <ol className="flex flex-col">
          <li className="grid grid-cols-[4.5rem_1fr] gap-3 border-border-hairline border-b py-3"><span className="font-mono font-semibold text-caption text-secondary-text">Now</span><span className="text-body text-ink">Payment held. {cancelBy ? `You can cancel free until ${day(cancelBy)}.` : "You can cancel free until the deadline."}</span></li>
          {campaign ? (
            <li className="grid grid-cols-[4.5rem_1fr] gap-3 border-border-hairline border-b py-3 last:border-0">
              <span className="font-mono font-semibold text-caption text-secondary-text">{day(campaign.deadline)}</span>
              <span className="text-body text-ink">{reached ? "MOQ is met - the supplier order goes in with this batch. We’ll SMS you as it ships." : `Deadline. At ${target}+ units we place the supplier order and SMS you.`}</span>
            </li>
          ) : null}
          {extras.estimated_delivery ?? campaign?.estimated_delivery ? (
            <li className="grid grid-cols-[4.5rem_1fr] gap-3 py-3">
              <span className="font-mono font-semibold text-caption text-secondary-text">~{day((extras.estimated_delivery ?? campaign?.estimated_delivery)!.to)}</span>
              <span className="text-body text-ink">Delivery{extras.ship_to_summary ? ` to ${extras.ship_to_summary}` : ""}.</span>
            </li>
          ) : null}
          {!campaign ? null : (
            <li className="py-3 text-caption text-secondary-text">If the group misses its target, you’re refunded in full within {config.refundSlaDays} working days - automatically.</li>
          )}
        </ol>
      </section>

      <section aria-labelledby="receipt" className="eka-rise rounded-card border border-border-card bg-surface p-5" style={{ ["--i" as string]: 3 }}>
        <h2 id="receipt" className="mb-2 font-bold text-body text-ink">Receipt</h2>
        <dl className="flex flex-col gap-2 text-body">
          {paidLine ? <div className="flex justify-between gap-3"><dt className="text-secondary-text">Paid with</dt><dd className="font-semibold text-ink">{paidLine}</dd></div> : null}
          {pay?.reference ? <div className="flex justify-between gap-3"><dt className="text-secondary-text">Reference</dt><dd className="font-mono font-semibold text-ink">{pay.reference}</dd></div> : null}
          <div className="flex justify-between gap-3"><dt className="text-secondary-text">Units · price</dt><dd className="font-mono text-ink">{order.quantity} × {ghs(Number(order.unit_price_locked))}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-secondary-text">Total held</dt><dd className="font-bold font-mono text-ink">{ghs(total)}</dd></div>
        </dl>
      </section>

      <div className="grid grid-cols-2 gap-2.5">
        <Link href={`/orders/${order.id}`} className="inline-flex h-12 items-center justify-center rounded-btn bg-primary font-bold text-body-lg text-primary-foreground">Track this order</Link>
        <Link href="/live" className="inline-flex h-12 items-center justify-center rounded-btn border border-border bg-surface font-bold text-body-lg text-ink">Keep browsing</Link>
      </div>
    </div>
  );
}
