import Link from "next/link";
import { notFound } from "next/navigation";

import { InfoNote, Panel, SegmentBar, Thumb, VStepper } from "@/features/account/components/ui";
import { fetchOrderX, fetchTrackingX } from "@/features/account/server";
import { ChangeAddressButton } from "@/features/orders/components/order-actions";
import { dateRange, dateTime, shortDate, trackingStages, type Step } from "@/features/orders/order-view";
import { MobileBar } from "@/features/shop/components/mobile-bar";
import { fetchCampaign } from "@/features/shop/queries";
import { getCustomerMe } from "@/features/shop/customer-session";
import { fetchAddresses } from "@/features/shop/server";
import { cn } from "@/lib/cn";

export const dynamic = "force-dynamic";
export const metadata = { title: "Shipment tracking" };

const HEADLINE: Record<string, string> = {
  factory: "Left the factory",
  sea: "On the way to Tema",
  customs: "Clearing customs at Tema",
  warehouse: "At our Accra warehouse",
  delivered: "Delivered",
};
const JOURNEY: Record<string, string> = {
  factory: "Left the factory",
  sea: "Sea freight to Ghana",
  customs: "Customs clearance",
  warehouse: "Accra warehouse",
  delivered: "Delivered to you",
};

/** Shipment tracking (designs: desktop + mobile). Supplier and factory city stay hidden (D6). */
export default async function TrackingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const o = await fetchOrderX(id);
  if (!o) notFound();
  const [t, campaign, addresses, me] = await Promise.all([fetchTrackingX(o.id), fetchCampaign(o.campaign).catch(() => null), fetchAddresses(), getCustomerMe()]);
  const code = o.code.replace(/^#/, "");
  const back = `/orders/${o.id}`;

  if (!t) {
    return (
      <div className="mx-auto max-w-lg">
        <MobileBar title="Tracking" backHref={back} />
        <Panel>
          <p className="font-bold text-body-lg text-ink">Tracking starts when your batch ships</p>
          <p className="mt-1 text-body text-secondary-text">Once the group’s container leaves the factory you’ll see every step here - and we’ll text you as it moves.</p>
          <Link href={back} className="mt-4 inline-flex h-11 items-center rounded-btn border border-border px-4 font-bold text-body text-ink">Back to order</Link>
        </Panel>
      </div>
    );
  }

  const { stages, current } = trackingStages(t);
  const cur = stages[current];
  const estimate = t.delivery_estimate ? dateRange(t.delivery_estimate.from, t.delivery_estimate.to) : t.eta ? shortDate(t.eta) : o.estimated_delivery ? dateRange(o.estimated_delivery.from, o.estimated_delivery.to) : null;
  const shipCode = t.shipment_code ?? o.shipment?.code ?? null;
  const lastUpdate = t.last_update_at ?? [...t.events].reverse().find((e) => e.stage_date)?.stage_date ?? null;
  const headline = cur ? (HEADLINE[cur.key] ?? cur.label) : "On its way";
  const place = o.ship_to?.area || o.ship_to?.city || null;
  const journey: Step[] = stages.map((s) => ({
    ...s,
    label: JOURNEY[s.key] ?? s.label,
    detail:
      s.detail ??
      ([s.place ? s.place : s.key === "factory" ? "China" : s.key === "sea" ? (t.route || null) : s.key === "customs" && s.state !== "upcoming" ? "Duty included in your price · nothing owed by you" : s.key === "delivered" ? place : null, s.date ? `${s.estimated ? "est. " : ""}${s.key === "delivered" && estimate ? estimate : shortDate(s.date)}` : null]
        .filter(Boolean)
        .join(" · ") || null),
  }));
  const updates = (t.updates?.length ? t.updates : t.events.filter((e) => e.stage_date).map((e) => ({ at: e.stage_date as string, text: JOURNEY[stages[["dispatched", "in_transit", "customs", "warehouse", "delivered"].indexOf(e.to_stage)]?.key ?? ""] ?? e.to_stage.replace(/_/g, " ") }))).sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const shipLines = o.ship_to ? [[o.ship_to.name, o.ship_to.phone].filter(Boolean).join(" · "), o.ship_to.line1, [o.ship_to.area, o.ship_to.city].filter(Boolean).join(", ")].filter(Boolean) : o.ship_to_summary ? [o.ship_to_summary] : [];
  const canMove = t.stage !== "out_for_delivery" && t.stage !== "delivered" && addresses.length > 1;
  const choices = addresses.map((a) => ({ id: a.id, title: [a.line1, a.area].filter(Boolean).join(", "), sub: [a.city, a.region].filter(Boolean).join(" · "), fee: a.delivery_fee !== null ? Number(a.delivery_fee) : null }));
  const fee = o.delivery_fee ? Number(o.delivery_fee) : null;
  const image = o.image_url ?? campaign?.images[0]?.url ?? null;
  const note = t.buyer_note ?? "Duty and clearing were included in your price - there is nothing to pay on delivery.";
  const deliveringTo = shipLines.length ? (
    <>
      <p className="text-body text-secondary-text">{shipLines.map((l) => <span key={l} className="block">{l}</span>)}</p>
      {canMove ? <ChangeAddressButton orderId={o.id} addresses={choices} currentFee={fee} defaultPhone={me?.phone ?? ""} credit={Number(me?.wallet_balance ?? 0) || 0} label={`Change address${t.stage === "delivered" ? "" : " before dispatch"}`} className="mt-3" /> : null}
    </>
  ) : null;

  return (
    <>
      <MobileBar title={shipCode ? `Shipment ${shipCode}` : "Tracking"} backHref={back} />
      <p className="mb-4 hidden text-caption text-secondary-text lg:block">
        <Link href="/orders" className="hover:text-ink">My orders</Link> / <Link href={back} className="hover:text-ink">{code}</Link> / Tracking
      </p>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-6">
        <div className="flex flex-col gap-3 lg:gap-5">
          <Panel index={0}>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h1 className="font-bold text-body-lg text-ink lg:text-[1.4rem]">{headline}</h1>
                <p className="font-mono text-caption text-secondary-text lg:font-sans lg:text-body">
                  <span className="hidden lg:inline">{[shipCode ? `Shipment ${shipCode}` : null, t.batch_units ? `${t.batch_units}-unit batch` : null].filter(Boolean).join(" · ")}{lastUpdate ? " · " : ""}</span>
                  {lastUpdate ? `last update ${dateTime(lastUpdate)}` : null}
                </p>
              </div>
              <span className="shrink-0 rounded-[6px] bg-accent/10 px-2 py-1 font-semibold text-accent text-caption lg:hidden">Stage {current + 1} of {stages.length}</span>
              {estimate ? (
                <div className="hidden shrink-0 text-right lg:block">
                  <p className="text-caption text-secondary-text">Delivery estimate</p>
                  <p className="font-bold font-mono text-display lg:text-[1.4rem] lg:leading-[inherit] text-ink">{estimate}</p>
                </div>
              ) : null}
            </div>
            <div className="mt-4 hidden lg:block"><SegmentBar steps={stages} /></div>
            <div className="mt-3 lg:hidden"><SegmentBar steps={stages} compact /></div>
            {estimate ? (
              <p className="mt-2.5 flex justify-between font-mono text-caption lg:hidden"><span className="text-secondary-text">Delivery estimate</span><span className="font-bold text-ink">{estimate}</span></p>
            ) : null}
            <InfoNote className="mt-4 hidden lg:flex">{note}</InfoNote>
          </Panel>

          <Panel className="lg:hidden" title="Journey" index={1}>
            <VStepper steps={journey} />
          </Panel>

          {updates.length ? (
            <Panel className="hidden lg:block" title="Updates" index={1}>
              <ul>
                {updates.map((u, i) => (
                  <li key={`${u.at}-${i}`} className={cn("grid grid-cols-[8.5rem_1fr] gap-4 py-3", i > 0 && "border-border-hairline border-t")}>
                    <span className="font-mono text-body text-secondary-text">{dateTime(u.at)}</span>
                    <span className="text-body text-ink">{u.text}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}

          {deliveringTo ? <Panel className="lg:hidden" title="Delivering to" index={2}>{deliveringTo}</Panel> : null}
          {t.batch_units ? <InfoNote className="lg:hidden">You’re part of a {t.batch_units}-unit batch. We update every buyer at the same time when the container moves.</InfoNote> : <InfoNote className="lg:hidden">{note}</InfoNote>}
        </div>

        <aside className="hidden flex-col gap-5 lg:flex">
          <Panel index={2}>
            <div className="flex gap-3">
              <Thumb src={image} className="size-14" />
              <div className="min-w-0">
                <p className="font-bold text-body text-ink">{o.campaign_title}</p>
                <p className="font-mono text-caption text-secondary-text">Qty {o.quantity} · ₵{Math.round(Number(o.total_amount)).toLocaleString("en-GH")} paid {shortDate(o.payment?.paid_at ?? o.created_at)}</p>
              </div>
            </div>
            <Link href={`/orders/${o.id}/receipt`} className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-btn border border-border bg-surface font-bold text-body text-ink hover:bg-background-modal">View receipt</Link>
          </Panel>
          {deliveringTo ? <Panel title="Delivering to" index={3}>{deliveringTo}</Panel> : null}
          <Panel title="Something wrong?" index={4}>
            <p className="text-body text-secondary-text">{t.delay_note ?? (estimate ? `If we miss ${estimate.split("–").pop()} we’ll message you with a new date.` : "We’ll message you if the date changes.")}</p>
            <Link href={`/support?order=${o.id}`} className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-btn bg-primary font-bold text-body text-primary-foreground">Contact support</Link>
          </Panel>
        </aside>
      </div>
    </>
  );
}
