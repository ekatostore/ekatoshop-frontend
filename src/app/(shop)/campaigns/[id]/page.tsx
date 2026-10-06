import { CheckCircle2 } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getPublicConfig } from "@/features/auth/public-info";
import { bandRange, closesPhrase, currentBand, ghs, isOpen, moqReached, percent, progressTone, tierBands, unitsLeft, words, type TierBand, dayMonth } from "@/features/shop/campaign-math";
import { BuyersList, DetailTabs, Gallery, HeroButtons, JoinPanel, StickyJoin, TimeRemaining, TrackView } from "@/features/shop/components/campaign-detail";
import { Chip, LiveBadge, ProgressTicks } from "@/features/shop/components/campaign-ui";
import { NotifyMe } from "@/features/shop/components/notify-me";
import { SaveButton } from "@/features/shop/components/save-button";
import { ShareSheet } from "@/features/shop/components/share-sheet";
import { fetchCampaign, fetchSavedMap } from "@/features/shop/queries";
import { getCustomerMe } from "@/features/shop/customer-session";
import { fetchAddresses, fetchSavedWallets } from "@/features/shop/server";
import { campaignIndexable, campaignJsonLd, campaignSeoDescription, campaignSeoTitle } from "@/features/shop/seo";
import type { ShopCampaign } from "@/features/shop/types";
import { rawServerJson } from "@/lib/api/raw-server";
import { hasSession } from "@/lib/auth/session";
import { cn } from "@/lib/cn";
import { jsonLd, NOINDEX, pageMetadata } from "@/lib/seo";
import { NextTierNudge } from "@/features/shop/components/next-tier";
import { ProductReviews } from "@/features/reviews/product-reviews";
import { LivePulse } from "@/features/shop/components/live-pulse";
import { QuickJoin } from "@/features/shop/components/quick-join";

export const dynamic = "force-dynamic";

const codeLabel = (c: ShopCampaign) => (/^\d+$/.test(c.code) ? `#GB-${c.code}` : `#${c.code}`);
const dateLabel = (iso: string | null | undefined) => (iso ? dayMonth(iso) : null);
const humanKey = (k: string) => k.replace(/[_-]+/g, " ").replace(/^\w/, (m) => m.toUpperCase());

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const c = await fetchCampaign((await params).id).catch(() => null);
  if (!c) return { title: "Group buy", robots: NOINDEX };
  return {
    ...pageMetadata({
      title: campaignSeoTitle(c),
      description: campaignSeoDescription(c),
      path: `/campaigns/${c.id}`,
      images: c.images.slice(0, 4).map((i) => i.url),
    }),
    ...(campaignIndexable(c) ? {} : { robots: NOINDEX }),
  };
}

async function refundPolicyText(): Promise<string | null> {
  try {
    const p = await rawServerJson<{ text?: string }>("customer", "/api/v1/shop/refund-policy/");
    return p.text?.trim() || null;
  } catch {
    return null;
  }
}

function TierCard({ bands, compact }: { bands: TierBand[]; compact: boolean }) {
  return (
    <section aria-labelledby={compact ? "tiers-d" : "tiers-m"} className="rounded-card border border-border-card bg-surface p-4 lg:p-5">
      <h2 id={compact ? "tiers-d" : "tiers-m"} className="mb-3 font-bold text-body-lg text-ink">
        {compact ? "Price tiers - locked at join" : "Price tiers - you lock the tier you join at"}
      </h2>
      <ul className="flex flex-col gap-2">
        {bands.map((b, i) => {
          const current = b.state === "current";
          const closed = b.state === "closed";
          return (
            <li key={b.tier.id} className={cn("flex items-center justify-between gap-3 rounded-btn border px-4 transition-colors", compact ? "py-2.5" : "py-3", current ? "eka-glow border-2 border-signal-good bg-callout-success" : "border-border-card", closed && "opacity-60")}>
              <div className="min-w-0">
                <p className={cn("font-semibold text-body", current ? "text-callout-success-fg" : closed ? "text-secondary-text" : "text-ink")}>
                  Tier {i + 1} · {bandRange(b)} units{current ? (compact ? " · current" : " - current") : ""}
                </p>
                {!compact ? (
                  <p className={cn("text-caption", current ? "text-callout-success-fg/80" : "text-muted")}>
                    {closed ? "Closed" : current ? "Join now to lock this price" : `Unlocks at ${b.min}`}
                  </p>
                ) : null}
              </div>
              <p className={cn("font-bold font-mono text-title tabular-nums", current ? "text-callout-success-fg" : closed ? "text-muted line-through" : "text-ink")}>{b.price.toLocaleString("en-GH")}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default async function CampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const campaign = await fetchCampaign(id);
  if (!campaign) notFound();

  const serverNow = new Date().toISOString();
  const now = new Date(serverNow);
  const signedIn = await hasSession("customer");
  const [config, savedMap, addresses, policy, h, me, wallets] = await Promise.all([
    getPublicConfig(),
    fetchSavedMap().catch(() => new Map<string, string>()),
    signedIn ? fetchAddresses() : Promise.resolve([]),
    refundPolicyText(),
    headers(),
    signedIn ? getCustomerMe() : Promise.resolve(null),
    signedIn ? fetchSavedWallets().catch(() => []) : Promise.resolve([]),
  ]);
  const region = (addresses.find((a) => a.is_default) ?? addresses[0])?.region ?? null;
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host") ?? "ekatostore.com"}`;
  // Short link as in the share design: ekatostore.com/c/2041.
  const shareUrl = /^\d+$/.test(campaign.code) ? `${origin}/c/${campaign.code}` : `${origin}/campaigns/${campaign.id}`;

  const c = campaign;
  const bands = tierBands(c);
  const band = currentBand(c);
  const reached = moqReached(c);
  const open = isOpen(c, now);
  const left = unitsLeft(c);
  const pct = percent(c);
  const tone = progressTone(c);
  const retail = c.retail_price_ghs ? Number(c.retail_price_ghs) : null;
  const saves = retail && band && retail > band.price ? retail - band.price : null;
  const deadline = dateLabel(c.deadline);
  const remaining = Date.parse(c.deadline) - now.getTime();
  const poPlaced = c.timeline?.some((m) => /supplier order/i.test(m.label) && m.state === "done") ?? false;
  const title = c.product_title || c.title;
  const specs = c.product_specs ? Object.entries(c.product_specs).filter(([, v]) => typeof v === "string" || typeof v === "number") : [];
  const isBest = band && bands.indexOf(band) === bands.length - 1 && bands.length > 1;

  const specRows = specs.length ? (
    <dl className="grid lg:grid-cols-2 lg:gap-x-10">
      {specs.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 border-border-hairline border-b py-3">
          <dt className="text-body text-secondary-text">{humanKey(k)}</dt>
          <dd className="text-right font-semibold text-body text-ink">{String(v)}</dd>
        </div>
      ))}
    </dl>
  ) : (
    <p className="py-4 text-body text-secondary-text">{c.description || "Specs are on the way."}</p>
  );
  const delivery = (
    <dl className="flex flex-col">
      {c.estimated_delivery ? (
        <div className="flex justify-between gap-4 border-border-hairline border-b py-3">
          <dt className="text-body text-secondary-text">Est. delivery</dt>
          <dd className="font-semibold text-body text-ink">{dateLabel(c.estimated_delivery.from)} – {dateLabel(c.estimated_delivery.to)}</dd>
        </div>
      ) : null}
      <div className="flex justify-between gap-4 border-border-hairline border-b py-3"><dt className="text-body text-secondary-text">Duty &amp; clearing</dt><dd className="font-semibold text-body text-ink">Included in the price</dd></div>
      <div className="flex justify-between gap-4 border-border-hairline border-b py-3"><dt className="text-body text-secondary-text">Delivery - Greater Accra</dt><dd className="font-semibold font-mono text-body text-ink">₵80</dd></div>
      <div className="flex justify-between gap-4 py-3"><dt className="text-body text-secondary-text">Delivery - other regions</dt><dd className="font-semibold font-mono text-body text-ink">₵150</dd></div>
    </dl>
  );
  const refund = (
    <div className="flex flex-col gap-2 py-4 text-body text-secondary-text">
      {policy ? <p className="whitespace-pre-line">{policy}</p> : null}
      <p>
        If the group misses its target by {deadline ?? "the deadline"}, you’re refunded in full within {config.refundSlaDays} working days - automatically.{" "}
        <Link href="/refund-policy" className="font-semibold text-accent hover:underline">Full refund policy</Link>
      </p>
    </div>
  );
  // One-tap re-join: a saved default address AND a default saved MoMo wallet (else normal checkout).
  const homeAddress = addresses.find((a) => a.is_default) ?? addresses[0] ?? null;
  const momo = wallets.find((w) => w.is_default) ?? null;
  const nowTier = c.tiers.find((t) => t.state === "current") ?? c.tiers[0];
  const quick =
    open && homeAddress && momo && nowTier
      ? { price: ghs(Number(nowTier.unit_price_ghs)), wallet: momo.masked || "saved number", place: homeAddress.city || "your address" }
      : null;

  const tabs = [
    { id: "specs", label: "Spec sheet", content: specRows },
    {
      id: "reviews",
      label: c.review_summary?.count ? `Reviews (${c.review_summary.count})` : "Reviews",
      content: <ProductReviews campaignId={c.id} summary={c.review_summary ?? null} />,
    },
    { id: "delivery", label: "Delivery & duty", content: delivery },
    { id: "buyers", label: c.buyers_count ? `Buyers (${c.buyers_count})` : "Buyers", content: <BuyersList campaignId={c.id} count={c.buyers_count ?? null} /> },
    { id: "refund", label: "Refund policy", content: refund },
  ];

  const progressCard = (desktop: boolean) => (
    <div className={cn("flex flex-col gap-2", !desktop && "rounded-card border border-border-card bg-surface p-4")}>
      <div className="flex items-center justify-between">
        <p className="font-bold text-body text-ink">MOQ progress</p>
        <p className={cn("font-mono font-semibold text-body tabular-nums", tone === "good" ? "text-signal-good" : "text-signal-warn")}>{pct}%</p>
      </div>
      <p className="flex items-baseline gap-2">
        <span className={cn("font-bold font-mono text-display-lg lg:text-[2.5rem] leading-none tabular-nums", reached ? "text-signal-good" : "text-ink")}>{c.committed_units}</span>
        <span className="font-mono text-body-lg text-secondary-text">/ {c.moq_target} units{desktop && c.buyers_count ? ` · ${c.buyers_count} buyers` : ""}</span>
      </p>
      <ProgressTicks value={c.committed_units / Math.max(1, c.moq_target)} tone={tone} className="h-3" />
      <div className="flex items-center justify-between gap-2 font-mono text-caption">
        <span className={cn("font-semibold", reached ? "text-signal-good" : "text-signal-good")}>
          {reached ? "Order confirmed - extra units ship in the same container" : desktop ? `${left} more unit${left === 1 ? "" : "s"} unlock the order` : `${left} more to unlock`}
        </span>
        {!desktop && c.buyers_count ? <span className="text-secondary-text">{c.buyers_count} buyers joined</span> : null}
      </div>
      {/* The next cheaper tier - truthful to "the price you join at is the price you pay". */}
      <NextTierNudge tiers={c.tiers} />
      {/* Live activity: "5 people joined in the last hour"; refreshes the page when someone joins. */}
      {open ? <LivePulse campaignId={c.id} units={c.committed_units} /> : null}
      {!desktop ? (
        <div className="mt-2 grid grid-cols-2 gap-3 border-border-hairline border-t pt-3">
          <div>
            <p className="text-caption text-secondary-text">Time remaining</p>
            <p className="text-heading text-signal-warn"><TimeRemaining deadline={c.deadline} serverNow={serverNow} /></p>
          </div>
          <div>
            <p className="text-caption text-secondary-text">{reached ? "Refund risk" : "If MOQ misses"}</p>
            <p className="font-bold text-body-lg text-ink">{reached ? "None - order placed" : `Full refund in ${config.refundSlaDays} days`}</p>
          </div>
        </div>
      ) : null}
    </div>
  );

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(campaignJsonLd(c))} />
      <TrackView campaignId={c.id} />

      {reached && open ? (
        <div className="relative left-1/2 -mt-5 mb-4 hidden w-screen -translate-x-1/2 bg-callout-success lg:-mt-8 lg:mb-6 lg:block">
          <p className="mx-auto flex max-w-desktop-frame items-center gap-2.5 px-6 py-3 font-semibold text-body text-callout-success-fg">
            <CheckCircle2 className="eka-pop size-5 shrink-0 text-signal-good" aria-hidden />
            MOQ reached{c.target_met_at ? ` on ${dateLabel(c.target_met_at)}` : ""} - {poPlaced ? "supplier order placed" : "the supplier order is being placed"}.{remaining > 0 ? ` Campaign stays open ${words(remaining)} more${band ? ` at Tier ${bands.indexOf(band) + 1}` : ""}.` : ""}
          </p>
        </div>
      ) : (
        <p className="mb-4 hidden text-caption text-secondary-text lg:block">
          <Link href="/live" className="hover:text-ink">Live campaigns</Link> / <Link href={c.category_slug ? `/categories/${c.category_slug}` : `/browse?category=${c.category_id}`} className="hover:text-ink">{c.category_name}</Link> / <span className="text-ink">{title}</span>
        </p>
      )}

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-8">
        <div className="flex flex-col gap-4 lg:gap-6">
          <div className="-mx-4 -mt-5 lg:mx-0 lg:mt-0">
            <Gallery
              campaign={c}
              className="aspect-[4/3] lg:aspect-[16/10]"
              overlay={
                <HeroButtons>
                  <ShareSheet title={title} shareUrl={shareUrl} unitsToGo={left} priceLabel={band ? ghs(band.price) : undefined} wasPriceLabel={saves && retail ? retail.toLocaleString("en-GH") : undefined} closesLabel={closesPhrase(c.deadline, now)} refCode={me?.referral_code} campaignId={c.id} trigger="icon" />
                  <SaveButton campaignId={c.id} initialSavedId={savedMap.get(c.id) ?? null} isAuthed={signedIn} nextPath={`/campaigns/${c.id}`} />
                </HeroButtons>
              }
            />
          </div>

          {/* Phone: title block */}
          <div className="-mx-4 -mt-4 flex flex-col gap-2 bg-surface px-4 pt-4 pb-5 lg:hidden">
            <div className="flex flex-wrap gap-2">
              <LiveBadge campaign={c} serverNow={serverNow} />
              <Chip tone="neutral">{c.category_name}</Chip>
            </div>
            <h1 className="font-bold text-display lg:text-[1.375rem] text-ink leading-7">{title}</h1>
            {c.description ? <p className="line-clamp-3 text-body text-secondary-text">{c.description}</p> : null}
          </div>

          <div className="lg:hidden">{progressCard(false)}</div>
          {quick ? (
            <div className="lg:hidden">
              <QuickJoin campaignId={c.id} {...quick} />
            </div>
          ) : null}
          <div className="lg:hidden">
            <TierCard bands={bands} compact={false} />
          </div>

          {c.timeline?.length ? (
            <section aria-labelledby="timeline" className="rounded-card border border-border-card bg-surface p-5">
              <h2 id="timeline" className="mb-4 font-bold text-body-lg text-ink">Fulfilment timeline for this batch</h2>
              <ol className="grid grid-cols-2 gap-x-2 gap-y-4 sm:grid-cols-5">
                {c.timeline.map((m) => (
                  <li key={m.stage} className="flex flex-col gap-1.5">
                    <span aria-hidden className={cn("eka-grow h-1 rounded-full", m.state === "done" ? "bg-signal-good" : m.state === "current" ? "bg-signal-warn" : "bg-border")} />
                    <span className={cn("font-semibold text-caption", m.state === "done" ? "text-signal-good" : m.state === "current" ? "text-signal-warn" : "text-muted")}>{m.label}</span>
                    <span className="font-mono text-caption text-secondary-text">{m.date ? `${m.estimated ? "est. " : ""}${dateLabel(m.date)}` : "-"}</span>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {!open ? <NotifyMe campaignId={c.id} signedIn={signedIn} reason={c.failure_reason_public ?? null} interest={c.relaunch_interest ?? null} /> : null}

          <DetailTabs tabs={tabs} />
        </div>

        <div className="hidden lg:sticky lg:top-24 lg:flex lg:h-fit lg:flex-col lg:gap-4">
          <section aria-labelledby="title-d" className="flex flex-col gap-4 rounded-card border border-border-card bg-surface p-5">
            <div className="flex items-start justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {reached ? (
                <>
                  <Chip tone="good">MOQ reached</Chip>
                  {remaining > 0 ? <Chip tone="info">Open {words(remaining)}</Chip> : null}
                </>
              ) : (
                <LiveBadge campaign={c} serverNow={serverNow} />
              )}
              <Chip tone="neutral" mono>{codeLabel(c)}</Chip>
            </div>
            {/* Desktop: the phone's photo overlay (share + save) is hidden here, so they live by the title. */}
            <div className="flex shrink-0 gap-2">
              <ShareSheet title={title} shareUrl={shareUrl} unitsToGo={left} priceLabel={band ? ghs(band.price) : undefined} wasPriceLabel={saves && retail ? retail.toLocaleString("en-GH") : undefined} closesLabel={closesPhrase(c.deadline, now)} refCode={me?.referral_code} campaignId={c.id} trigger="icon" />
              <SaveButton campaignId={c.id} initialSavedId={savedMap.get(c.id) ?? null} isAuthed={signedIn} nextPath={`/campaigns/${c.id}`} className="border border-border-card" />
            </div>
            </div>
            <h1 id="title-d" className="font-bold text-display lg:text-[1.375rem] text-ink leading-7">{title}</h1>
            <div>
              <p className="flex flex-wrap items-baseline gap-2">
                <span className="font-bold font-mono text-display-lg lg:text-[2rem] text-ink leading-none tabular-nums">{band ? ghs(band.price) : "-"}</span>
                {saves && retail ? <span className="font-mono text-body-lg text-muted line-through">{retail.toLocaleString("en-GH")}</span> : null}
                {reached && isBest ? <Chip tone="good">Best tier unlocked</Chip> : null}
              </p>
              {saves && retail ? <p className="mt-1 text-caption text-secondary-text">Retail {ghs(retail)} · you save {saves.toLocaleString("en-GH")} per unit</p> : null}
            </div>
            <div className="h-px bg-border-hairline" />
            {progressCard(true)}
            {open ? <JoinPanel campaign={c} /> : null}
            {quick ? <QuickJoin campaignId={c.id} {...quick} /> : null}
            <p className="text-caption text-secondary-text">
              {reached
                ? `No refund risk on this campaign - MOQ is already met${poPlaced ? " and the supplier order is placed" : ""}.`
                : `Charged in full now and held. If the campaign misses MOQ by ${deadline}, you’re refunded automatically within ${config.refundSlaDays} working days.`}
            </p>
          </section>
          <TierCard bands={bands} compact />
        </div>
      </div>

      {open ? <StickyJoin campaign={c} region={region} /> : null}
    </>
  );
}
