import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { LinkArrow } from "@/components/ui/link-arrow";
import { InfoNote, Panel, SegmentBar, Thumb, VStepper } from "@/features/account/components/ui";
import { fetchOrderX, fetchRefunds, fetchTrackingX } from "@/features/account/server";
import { getPublicConfig } from "@/features/auth/public-info";
import { paidWith } from "@/features/checkout/checkout-flow";
import { CancelOrderButton, ChangeAddressButton } from "@/features/orders/components/order-actions";
import { cancelFacts } from "@/features/orders/order-cards";
import { dateTime, isFailedCampaign, orderEvents, orderPill, orderTimeline, refundSteps, shortDate } from "@/features/orders/order-view";
import { applyCatalog, parseCatalogQuery } from "@/features/shop/catalog";
import { currentBand, dayMonth, deliveryLabel, isOpen, progressTone, tierBands, words } from "@/features/shop/campaign-math";
import { Chip, ProgressTicks } from "@/features/shop/components/campaign-ui";
import { MobileBar } from "@/features/shop/components/mobile-bar";
import { fetchCampaign } from "@/features/shop/queries";
import { getCustomerMe } from "@/features/shop/customer-session";
import { fetchAddresses, fetchCatalog, fetchCategoryList } from "@/features/shop/server";
import { cn } from "@/lib/cn";
import { ReviewCard } from "@/features/reviews/review-card";
import { HandoverCode } from "@/features/orders/components/handover-code";
import { RefundTracker } from "@/features/orders/components/refund-tracker";
import { UndoCancel } from "@/features/orders/components/undo-cancel";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const o = await fetchOrderX((await params).id).catch(() => null);
  return { title: o ? `Order ${o.code}` : "Order" };
}

const btn = "inline-flex h-11 items-center justify-center rounded-btn px-4 font-bold text-body transition-transform active:scale-[0.98]";
const outline = cn(btn, "border border-border bg-surface text-ink hover:bg-background-modal");
const solid = cn(btn, "bg-primary text-primary-foreground hover:bg-primary/90");

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const o = await fetchOrderX(id);
  if (!o) notFound();

  const now = new Date();
  const shipped = o.status === "in_transit" || o.status === "delivered";
  const [campaign, tracking, refunds, config, addresses, me] = await Promise.all([
    fetchCampaign(o.campaign).catch(() => null),
    o.status === "ordered" || shipped ? fetchTrackingX(o.id) : Promise.resolve(null),
    o.refund || o.status === "cancelled" ? fetchRefunds() : Promise.resolve([]),
    getPublicConfig(),
    o.status === "awaiting_moq" || o.status === "ordered" || o.status === "in_transit" ? fetchAddresses() : Promise.resolve([]),
    getCustomerMe(),
  ]);
  const refund = o.refund ?? refunds.find((r) => r.order === o.id) ?? null;
  const pill = orderPill(o);
  const code = `#${o.code.replace(/^#/, "")}`;
  const total = Number(o.total_amount);
  const unit = Number(o.unit_price_locked);
  const delivery = o.delivery_fee ? Number(o.delivery_fee) : 0;
  const paid = paidWith(o.payment);
  const payLine = [paid?.replace("Mobile Money", "MoMo"), o.payment?.paid_at ? shortDate(o.payment.paid_at) : shortDate(o.created_at), o.payment?.reference].filter(Boolean).join(" · ");
  const tierShort = o.tier_label?.match(/tier\s*\d+/i)?.[0].replace(/^t/, "T") ?? o.tier_label;
  const shipCode = o.shipment?.code ?? tracking?.shipment_code ?? null;
  const image = o.image_url ?? o.campaign_summary?.image_url ?? campaign?.images[0]?.url ?? null;
  const shipTo = o.ship_to;
  const shipLines = shipTo ? [[shipTo.name, shipTo.phone].filter(Boolean).join(" · "), shipTo.line1, [shipTo.area, shipTo.city].filter(Boolean).join(", ")].filter(Boolean) : o.ship_to_summary ? [o.ship_to_summary] : [];
  const canCancel = o.status === "awaiting_moq" && o.escrow_state === "held" && (!o.can_cancel_until || Date.parse(o.can_cancel_until) > now.getTime());
  const canMove = (o.status === "awaiting_moq" || o.status === "ordered" || (o.status === "in_transit" && tracking?.stage !== "out_for_delivery")) && addresses.length > 1;
  const addressChoices = addresses.map((a) => ({ id: a.id, title: [a.line1, a.area].filter(Boolean).join(", "), sub: [a.city, a.region].filter(Boolean).join(" · "), fee: a.delivery_fee !== null ? Number(a.delivery_fee) : null }));

  const product = (
    <div className="flex gap-3">
      <Thumb src={image} className="size-14" />
      <div className="min-w-0 flex-1">
        <p className="font-bold text-body-lg text-ink leading-6">{o.campaign_title}</p>
        <p className="font-mono text-caption text-secondary-text">Qty {o.quantity} × GHS {unit.toLocaleString("en-GH")} · {tierShort}{o.status !== "cancelled" ? " locked" : ""}</p>
        <Chip tone={pill.tone} className="mt-1.5">{refund && o.status === "cancelled" ? (refund.status === "completed" ? "Refunded" : "Refund pending") : pill.label}</Chip>
      </div>
    </div>
  );

  /* ───────── Cancelled / failed ───────── */
  if (o.status === "cancelled" || refund) {
    const failed = isFailedCampaign(o);
    // The order's own campaign card (A2) covers a campaign that can no longer be fetched.
    const cs = o.campaign_summary;
    const facts = campaign ? { committed_units: campaign.committed_units, moq_target: campaign.moq_target, deadline: campaign.deadline, closed_at: campaign.closed_at ?? cs?.closed_at ?? null } : cs ? { committed_units: cs.committed_units, moq_target: cs.moq_target, deadline: cs.deadline, closed_at: cs.closed_at ?? null } : null;
    const steps = refundSteps(o, refund, facts);
    const to = refund?.destination_masked ? `${refund.destination_provider ?? "MoMo"} ${refund.destination_masked}` : paid ?? "the method you paid with";
    const done = refund?.status === "completed" || o.escrow_state === "refunded";
    const open = campaign && isOpen(campaign, now) && !failed ? campaign : null;
    const band = open ? currentBand(open) : null;
    const bandNo = open && band ? tierBands(open).indexOf(band) + 1 : null;
    let similar = null as Awaited<ReturnType<typeof fetchCatalog>>["campaigns"][number] | null;
    if (failed) {
      const [{ campaigns }, categories] = await Promise.all([fetchCatalog(), fetchCategoryList()]);
      const pool = campaigns.filter((c) => c.id !== o.campaign && isOpen(c, now));
      const sameCat = campaign ? applyCatalog(pool, parseCatalogQuery({ category: campaign.category_id }), { now, categories }).results : [];
      similar = sameCat[0] ?? applyCatalog(pool, parseCatalogQuery({}), { now, categories }).results[0] ?? null;
    }
    const expected = refund?.sla_due_at && !done ? dayMonth(refund.sla_due_at) : null;

    return (
      <div className="mx-auto flex max-w-2xl flex-col gap-3">
        <MobileBar title={`Order ${code}`} backHref="/orders?tab=refunds" />
        <p className="mb-1 hidden text-caption text-secondary-text lg:block"><Link href="/orders?tab=refunds" className="hover:text-ink">My orders</Link> / {code}</p>

        {failed ? (
          <div className="eka-rise -mx-4 -mt-3 bg-danger/10 px-4 py-4 sm:mx-0 sm:mt-0 sm:rounded-card">
            <h1 className="font-bold text-body-lg text-danger">Campaign didn’t reach MOQ</h1>
            <p className="mt-1 text-body text-danger/90">
              It closed{facts ? ` at ${facts.committed_units} of ${facts.moq_target} units on ${dayMonth(facts.closed_at ?? facts.deadline)}` : ""}. Your full GHS {Math.round(total).toLocaleString("en-GH")} is {done ? "refunded" : "being refunded - nothing for you to do"}.
            </p>
          </div>
        ) : (
          <div className="eka-rise -mx-4 -mt-3 flex gap-3 border-border-hairline border-b bg-surface px-4 py-4 sm:mx-0 sm:mt-0 sm:rounded-card sm:border">
            <CheckCircle2 className="eka-pop mt-0.5 size-7 shrink-0 text-secondary-text" aria-hidden />
            <div>
              <h1 className="font-bold text-body-lg text-ink">{done ? "Cancelled - refunded" : "Cancelled - refund on the way"}</h1>
              <p className="mt-0.5 text-body text-secondary-text">
                ₵{Math.round(total).toLocaleString("en-GH")} {done ? "went back" : "is heading back"} to {to}.{refund?.code ? ` Reference ${refund.code}.` : ""}
              </p>
            </div>
          </div>
        )}

        {failed ? <Panel index={1}>{product}</Panel> : null}

        <Panel title="Refund status" index={2}>
          <VStepper
            steps={steps}
            accent="warn"
            extras={{
              refund:
                steps.some((s) => s.key === "refund" && s.state === "current") && expected && failed ? (
                  <span className="mt-2 inline-block rounded-[6px] border border-callout-warn-border bg-callout-warn px-2.5 py-1 font-mono font-semibold text-caption text-callout-warn-fg">Expected by {expected}</span>
                ) : null,
            }}
          />
          {refund?.status === "failed" ? <InfoNote tone="bad" className="mt-3">We couldn’t send this refund. Our team is on it - ask us below if you’d like an update.</InfoNote> : null}
        </Panel>

        {similar ? (
          <Panel title="Similar campaign running now" index={3}>
            <div className="flex gap-3">
              <Thumb src={similar.images[0]?.url} className="size-14" />
              <div className="min-w-0">
                <p className="font-bold text-body-lg text-ink">{similar.product_title || similar.title}</p>
                <p className="font-mono text-caption text-secondary-text">GHS {(currentBand(similar)?.price ?? 0).toLocaleString("en-GH")} · {similar.committed_units} / {similar.moq_target}</p>
              </div>
            </div>
            <ProgressTicks value={similar.committed_units / Math.max(1, similar.moq_target)} tone={progressTone(similar)} className="mt-3" />
            <Link href={`/campaigns/${similar.id}`} className={cn(solid, "mt-3 h-12 w-full text-body-lg")}>View campaign</Link>
          </Panel>
        ) : null}

        {open && band ? (
          <Panel title="The campaign is still open" index={3}>
            <p className="text-body text-secondary-text">
              {open.committed_units} of {open.moq_target} units, closing in {words(Date.parse(open.deadline) - now.getTime())}. Tier {bandNo} at ₵{band.price.toLocaleString("en-GH")} is still the current price.
            </p>
            <ProgressTicks value={open.committed_units / Math.max(1, open.moq_target)} tone={progressTone(open)} className="mt-3" />
            <Link href={`/campaigns/${open.id}?join=1`} className={cn(solid, "mt-3 h-12 w-full text-body-lg")}>Rejoin at Tier {bandNo}</Link>
          </Panel>
        ) : null}

        <Link href={`/support?order=${o.id}`} className={cn(outline, "h-12 w-full text-body-lg")}>{failed ? "Ask about this refund" : "Contact support about this"}</Link>
      </div>
    );
  }

  /* ───────── Normal ───────── */
  const steps = orderTimeline(o, { campaign, tracking });
  const events = orderEvents(o, tracking, refund);
  const note = o.status_note ?? tracking?.buyer_note ?? null;
  const facts = canCancel ? cancelFacts(o, campaign, config.cancelRefundDays) : null;

  const payment = (
    <dl className="flex flex-col gap-2 text-body">
      <div className="flex justify-between"><dt className="text-secondary-text">{o.quantity} × GHS {unit.toLocaleString("en-GH")}</dt><dd className="font-mono text-ink">{(unit * o.quantity).toLocaleString("en-GH")}</dd></div>
      <div className="flex justify-between"><dt className="text-secondary-text">{deliveryLabel(shipTo?.region ?? null, shipTo?.city ?? null)}</dt><dd className="font-mono text-ink">{delivery ? delivery.toLocaleString("en-GH") : "-"}</dd></div>
      <div className="mt-1 flex items-baseline justify-between border-border-hairline border-t pt-3">
        <dt className="font-bold text-body-lg text-ink">{o.escrow_state === "held" ? "Paid · held" : "Paid in full"}</dt>
        <dd className="font-bold font-mono text-display lg:text-[1.4rem] lg:leading-[inherit] text-ink">GHS {Math.round(total).toLocaleString("en-GH")}</dd>
      </div>
      {payLine ? <p className="font-mono text-caption text-muted">{payLine}</p> : null}
    </dl>
  );

  return (
    <>
      <MobileBar title={`Order ${code}`} backHref="/orders" />

      {/* Desktop header */}
      <div className="mb-6 hidden items-end justify-between gap-6 lg:flex">
        <div>
          <p className="text-caption text-secondary-text"><Link href="/orders" className="hover:text-ink">My orders</Link> / {code}</p>
          <h1 className="mt-1 font-bold text-display-lg lg:text-[1.75rem] text-ink leading-9">{o.campaign_title}</h1>
          <div className="mt-2 flex gap-2">
            <Chip tone={pill.tone}>{pill.label}</Chip>
            {shipCode ? <Chip tone="neutral" mono>{shipCode}</Chip> : null}
          </div>
        </div>
        <div className="flex gap-2.5">
          {facts ? <CancelOrderButton facts={facts} /> : null}
          <Link href={`/orders/${o.id}/receipt`} className={outline}>Download receipt</Link>
          <Link href={`/support?order=${o.id}`} className={solid}>Contact support</Link>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-6">
        <div className="flex flex-col gap-3 lg:gap-5">
          <Panel className="lg:hidden" index={0}>{product}</Panel>

          {/* Delivered: rate it - verified reviews help the next buyers of this product. */}
          {o.handover_code ? <HandoverCode code={o.handover_code} /> : null}
          {o.cancel_undo_until ? <UndoCancel orderId={o.id} until={o.cancel_undo_until} /> : null}
          {o.refund ? <RefundTracker refund={o.refund} /> : null}
          {o.can_review ? <ReviewCard orderId={o.id} productTitle={o.campaign_title} initial={o.review ?? null} /> : null}

          {/* Phone: vertical status */}
          <Panel className="lg:hidden" title="Status" action={shipCode ? <span className="font-mono text-caption text-muted">{shipCode}</span> : undefined} index={1}>
            <VStepper
              steps={steps}
              extras={{
                shipped: steps.some((s) => s.key === "shipped" && s.state === "current") ? (
                  <Link href={`/orders/${o.id}/tracking`} className="mt-2.5 inline-flex h-11 items-center rounded-btn border border-accent/30 bg-accent/5 px-5 font-bold text-accent text-body">View shipment tracking</Link>
                ) : null,
              }}
            />
            {note ? <InfoNote className="mt-3">{note}</InfoNote> : null}
          </Panel>

          {/* Desktop: segment bar */}
          <Panel className="hidden lg:block" title="Order timeline" index={0}>
            <SegmentBar steps={steps} />
            {note ? <InfoNote className="mt-5">{note}</InfoNote> : null}
            {shipped ? <Link href={`/orders/${o.id}/tracking`} className="mt-4 inline-block font-semibold text-accent text-body hover:underline">View shipment tracking<LinkArrow /></Link> : null}
          </Panel>

          <Panel className="hidden overflow-hidden p-0 lg:block lg:p-0" index={1}>
            <h2 className="px-5 pt-5 pb-3 font-bold text-body-lg text-ink">Event log</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-body">
                <thead className="bg-table-head text-left font-mono text-caption text-secondary-text uppercase tracking-[0.06em]">
                  <tr><th className="px-5 py-2.5 font-medium">Date</th><th className="px-5 py-2.5 font-medium">Event</th><th className="px-5 py-2.5 font-medium">Reference</th></tr>
                </thead>
                <tbody>
                  {events.map((e, i) => (
                    <tr key={`${e.at}-${i}`} className="border-border-hairline border-t">
                      <td className="whitespace-nowrap px-5 py-3 font-mono text-secondary-text">{dateTime(e.at)}</td>
                      <td className="px-5 py-3 text-ink">{e.text}</td>
                      <td className="px-5 py-3 font-mono text-secondary-text">{e.reference ?? ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel className="lg:hidden" title="Payment" index={2}>{payment}</Panel>
          {shipLines.length ? (
            <Panel className="lg:hidden" title="Delivering to" index={3}>
              <p className="text-body text-secondary-text">{shipLines.map((l) => <span key={l} className="block">{l}</span>)}</p>
              {canMove ? <ChangeAddressButton orderId={o.id} addresses={addressChoices} currentFee={delivery || null} label="Change before dispatch" defaultPhone={me?.phone ?? ""} credit={Number(me?.wallet_balance ?? 0) || 0} className="mt-3" /> : null}
            </Panel>
          ) : null}
          <div className="grid grid-cols-2 gap-2.5 lg:hidden">
            <Link href={`/support?order=${o.id}`} className={cn(outline, "h-12")}>Contact support</Link>
            <Link href={`/orders/${o.id}/receipt`} className={cn(outline, "h-12")}>Download receipt</Link>
          </div>
          {facts ? <CancelOrderButton facts={facts} className="h-12 w-full lg:hidden" /> : null}
        </div>

        <aside className="hidden flex-col gap-5 lg:flex">
          <Panel index={2}>
            <div className="flex gap-3 border-border-hairline border-b pb-4">
              <Thumb src={image} className="size-14" />
              <div className="min-w-0">
                <p className="font-bold text-body text-ink">{o.campaign_title}</p>
                <p className="font-mono text-caption text-secondary-text">Qty {o.quantity} · {tierShort} locked</p>
              </div>
            </div>
            <div className="pt-4">{payment}</div>
          </Panel>
          {shipLines.length ? (
            <Panel title="Delivering to" index={3}>
              <p className="text-body text-secondary-text">{shipLines.map((l) => <span key={l} className="block">{l}</span>)}</p>
              {canMove ? <ChangeAddressButton orderId={o.id} addresses={addressChoices} currentFee={delivery || null} label="Change before dispatch" defaultPhone={me?.phone ?? ""} credit={Number(me?.wallet_balance ?? 0) || 0} className="mt-4" /> : null}
            </Panel>
          ) : null}
        </aside>
      </div>
    </>
  );
}
