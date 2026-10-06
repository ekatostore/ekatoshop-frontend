"use client";

import { ArrowLeft, Minus, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { trafficChannel } from "@/lib/analytics";
import { cn } from "@/lib/cn";
import { cldResponsive, cldUrl } from "@/features/uploads/cloudinary";
import { useLite } from "@/lib/lite/lite-provider";

import { currentBand, ghs, localQuote, maxQuantity, moqReached, split, tierBands, unitsLeft, deliveryLabel } from "../campaign-math";
import type { ShopCampaign } from "../types";
import { ProductImage, useServerNow } from "./campaign-ui";
import { Sheet } from "./sheet";

/* ───────── Funnel events (powers Ops → Reports conversion) ───────── */

function deviceId(): string {
  try {
    const k = "eka:device";
    const v = window.localStorage.getItem(k) ?? crypto.randomUUID();
    window.localStorage.setItem(k, v);
    return v;
  } catch {
    return "anonymous";
  }
}

export function track(event: "campaign_view" | "detail_open" | "join_sheet_start" | "checkout_reached", campaignId: string) {
  const device = /android/i.test(navigator.userAgent) ? "android" : /iphone|ipad/i.test(navigator.userAgent) ? "ios" : "web";
  // Where this visit came from (utm_source, a ?ref= link, or the referring site) - first touch per session.
  const body = JSON.stringify({ event, campaign_id: campaignId, device_id: deviceId(), channel: trafficChannel(), device });
  // Fire-and-forget; never blocks the page.
  void fetch("/api/v1/shop/events/", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => undefined);
}

export function TrackView({ campaignId }: { campaignId: string }) {
  useEffect(() => track("detail_open", campaignId), [campaignId]);
  return null;
}

/* ───────── Gallery ───────── */

/** Swipeable on phones (scroll-snap), thumbnails on desktop. */
export function Gallery({ campaign, className, overlay }: { campaign: ShopCampaign; className?: string; overlay?: ReactNode }) {
  const images = [...campaign.images].sort((a, b) => a.sort_order - b.sort_order);
  const { lite } = useLite();
  const [active, setActive] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  const go = (i: number) => {
    setActive(i);
    strip.current?.children[i]?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
  };
  if (images.length === 0) {
    return (
      <div className={cn("relative overflow-hidden lg:rounded-card", className)}>
        <ProductImage campaign={campaign} />
        {overlay}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {/* Whole product always visible (object-contain on white, the product-photo norm) - a wide
          frame with object-cover used to crop the top and bottom of most photos. */}
      <div className={cn("relative overflow-hidden bg-white lg:rounded-card lg:border lg:border-border-card", className)}>
        <div
          ref={strip}
          className="flex h-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]"
          onScroll={(e) => {
            const el = e.currentTarget;
            setActive(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
          }}
        >
          {images.map((img, i) => (
            // eslint-disable-next-line @next/next/no-img-element -- remote CDN URLs
            <img key={img.id} {...cldResponsive(img.url, [480, 720, 1080], { sizes: "(min-width: 1024px) 600px, 100vw", lite })} alt={i === 0 ? campaign.product_title : ""} loading={i === 0 ? "eager" : "lazy"} className="h-full w-full shrink-0 snap-start bg-white object-contain" />
          ))}
        </div>
        {images.length > 1 ? (
          <div className="absolute inset-x-0 bottom-2.5 flex justify-center gap-1.5 lg:hidden" aria-hidden>
            {images.map((img, i) => (
              <span key={img.id} className={cn("h-1.5 rounded-full bg-on-solid/80 transition-all", i === active ? "w-4" : "w-1.5 opacity-60")} />
            ))}
          </div>
        ) : null}
        {overlay}
      </div>
      {images.length > 1 ? (
        <div className="hidden gap-2.5 lg:flex">
          {images.map((img, i) => (
            <button key={img.id} type="button" onClick={() => go(i)} aria-label={`Photo ${i + 1} of ${images.length}`} aria-current={i === active} className={cn("h-16 w-20 overflow-hidden rounded-box border-2 transition-colors", i === active ? "border-accent" : "border-transparent opacity-80 hover:opacity-100")}>
              {/* eslint-disable-next-line @next/next/no-img-element -- remote CDN URLs */}
              <img src={cldUrl(img.url, { w: 160, eco: lite })} alt="" loading="lazy" className="size-full bg-white object-contain" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/* ───────── Quantity ───────── */

export function QtyStepper({ value, onChange, max, size = "md" }: { value: number; onChange: (n: number) => void; max: number; size?: "md" | "lg" }) {
  const btn = "grid place-items-center rounded-btn text-secondary-text transition-colors hover:bg-background-modal hover:text-ink disabled:opacity-30 active:scale-95";
  return (
    <div role="group" aria-label="Quantity" className={cn("flex items-center justify-between rounded-btn border border-border bg-surface", size === "lg" ? "h-14 w-full px-2 sm:w-44" : "h-12 w-[7.5rem] px-1")}>
      <button type="button" aria-label="One fewer" disabled={value <= 1} onClick={() => onChange(value - 1)} className={cn(btn, "size-10")}>
        <Minus className="size-4" aria-hidden />
      </button>
      <output aria-live="polite" className={cn("font-bold font-mono tabular-nums text-ink", size === "lg" ? "text-heading" : "text-title")}>{value}</output>
      <button type="button" aria-label="One more" disabled={value >= max} onClick={() => onChange(value + 1)} className={cn(btn, "size-10")}>
        <Plus className="size-4" aria-hidden />
      </button>
    </div>
  );
}

const checkoutHref = (id: string, qty: number) => `/checkout?campaign=${encodeURIComponent(id)}&qty=${qty}`;

/* ───────── Desktop purchase row ───────── */

export function JoinPanel({ campaign }: { campaign: ShopCampaign }) {
  const [qty, setQty] = useState(1);
  const band = currentBand(campaign);
  const reached = moqReached(campaign);
  const max = maxQuantity(campaign);
  const total = (band?.price ?? 0) * qty;
  return (
    <div className="flex gap-3">
      <QtyStepper value={qty} onChange={setQty} max={max} />
      <Link
        href={checkoutHref(campaign.id, qty)}
        onClick={() => track("join_sheet_start", campaign.id)}
        data-needs-network
        className={cn(
          "inline-flex h-12 flex-1 items-center justify-center rounded-btn px-4 font-bold text-body-lg transition-[background-color,transform] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:translate-y-px",
          reached ? "bg-success-solid text-on-solid hover:bg-success-solid/90" : "bg-primary text-primary-foreground hover:bg-primary/90",
        )}
      >
        {reached ? `Join at ${ghs(band?.price ?? 0)} - ${ghs(total)}` : `Join pre-order - ${ghs(total)}`}
      </Link>
    </div>
  );
}

/* ───────── Phone: sticky bar + join sheet ───────── */

export function StickyJoin({ campaign, region }: { campaign: ShopCampaign; region: string | null }) {
  const params = useSearchParams();
  const router = useRouter();
  const [open, setOpen] = useState(params.get("join") === "1");
  const [qty, setQty] = useState(1);
  const band = currentBand(campaign);
  const bands = tierBands(campaign);
  const max = maxQuantity(campaign);
  const quote = localQuote(campaign, qty, region);
  const left = unitsLeft(campaign);
  const reached = moqReached(campaign);
  const tierIndex = band ? bands.indexOf(band) + 1 : 1;
  const nextUnlock = bands.find((b) => b.state === "upcoming");

  const openSheet = useCallback(() => {
    setOpen(true);
    track("join_sheet_start", campaign.id);
  }, [campaign.id]);
  useEffect(() => {
    if (params.get("join") === "1") track("join_sheet_start", campaign.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    if (params.get("join")) router.replace(`/campaigns/${campaign.id}`, { scroll: false });
  }, [params, router, campaign.id]);

  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-40 border-border-hairline border-t bg-surface/95 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] backdrop-blur lg:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0">
            <p className="text-caption text-secondary-text">Your price locked</p>
            <p className="font-bold font-mono text-heading text-ink tabular-nums">{band ? ghs(band.price) : "-"}</p>
          </div>
          <button type="button" data-needs-network onClick={openSheet} className={cn("h-12 flex-1 rounded-btn font-bold text-body-lg transition-[background-color,transform] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:translate-y-px", reached ? "bg-success-solid text-on-solid hover:bg-success-solid/90" : "bg-primary text-primary-foreground hover:bg-primary/90")}>
            Join pre-order
          </button>
        </div>
      </div>

      <Sheet
        open={open}
        onClose={close}
        title="Join pre-order"
        subtitle={campaign.product_title || campaign.title}
        footer={
          <div className="flex flex-col gap-2">
            <Link href={checkoutHref(campaign.id, qty)} className="inline-flex h-12 items-center justify-center rounded-btn bg-primary font-bold text-body-lg text-primary-foreground transition-transform active:scale-[0.98]">
              Continue to payment
            </Link>
            <p className="text-center text-caption text-muted">{reached ? "MOQ met - your order ships with this batch." : "Held until MOQ. Auto-refunded if the campaign fails."}</p>
          </div>
        }
      >
        <div className="flex flex-col gap-4 pb-2">
          {band ? (
            <div className="rounded-card border border-callout-success-border bg-callout-success px-4 py-3">
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-semibold text-body text-callout-success-fg">Tier {tierIndex} price locks when you pay</p>
                <p className="font-bold font-mono text-heading text-callout-success-fg tabular-nums">{band.price.toLocaleString("en-GH")}</p>
              </div>
              <p className="mt-1 text-caption text-callout-success-fg/90">
                {nextUnlock ? `If the group reaches ${nextUnlock.min} units you keep this price - tier changes don’t affect you.` : "This is the best tier - you keep this price."}
              </p>
            </div>
          ) : null}
          <div>
            <p className="mb-2 font-semibold text-body text-ink">Quantity</p>
            <div className="flex items-center gap-3">
              <QtyStepper value={qty} onChange={setQty} max={max} size="lg" />
              <p className="text-caption text-secondary-text">
                Max {max} per buyer.
                <br />
                {reached ? "MOQ already met." : `${left} unit${left === 1 ? "" : "s"} to MOQ.`}
              </p>
            </div>
          </div>
          <dl className="flex flex-col gap-2 border-border-hairline border-t pt-3 text-body">
            <div className="flex justify-between"><dt className="text-secondary-text">{qty} × {ghs(quote.unitPrice)}</dt><dd className="font-mono text-ink tabular-nums">{quote.subtotal.toLocaleString("en-GH")}</dd></div>
            <div className="flex justify-between"><dt className="text-secondary-text">Duty &amp; clearing</dt><dd className="font-mono text-ink">included</dd></div>
            <div className="flex justify-between"><dt className="text-secondary-text">{deliveryLabel(region)}</dt><dd className="font-mono text-ink tabular-nums">{quote.delivery}</dd></div>
          </dl>
          <div className="flex items-center justify-between border-border-hairline border-t pt-3">
            <p className="font-bold text-body-lg text-ink">Charged today</p>
            <p className="font-bold font-mono text-display lg:text-[1.5rem] lg:leading-[inherit] text-ink tabular-nums">{ghs(quote.total)}</p>
          </div>
        </div>
      </Sheet>
    </>
  );
}

/* ───────── Live countdown line ───────── */

export function TimeRemaining({ deadline, serverNow }: { deadline: string; serverNow: string }) {
  const now = useServerNow(serverNow);
  const s = split(Date.parse(deadline) - now.getTime());
  const p2 = (n: number) => String(n).padStart(2, "0");
  const text = s.days > 0 ? `${s.days}d ${p2(s.hours)}:${p2(s.minutes)}:${p2(s.seconds)}` : `${p2(s.hours)}:${p2(s.minutes)}:${p2(s.seconds)}`;
  return (
    <span className="font-bold font-mono tabular-nums" suppressHydrationWarning>
      {s.totalMs > 0 ? text : "Closed"}
    </span>
  );
}

/* ───────── Tabs ───────── */

export function DetailTabs({ tabs }: { tabs: Array<{ id: string; label: string; content: ReactNode }> }) {
  const [active, setActive] = useState(tabs[0]?.id ?? "");
  return (
    <div className="overflow-hidden rounded-card border border-border-card bg-surface">
      <div role="tablist" className="hide-scrollbar flex gap-6 overflow-x-auto overflow-y-hidden border-border-hairline border-b px-5">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            id={`tab-${t.id}`}
            aria-selected={active === t.id}
            aria-controls={`panel-${t.id}`}
            onClick={() => setActive(t.id)}
            className={cn("-mb-px shrink-0 border-b-2 py-3.5 font-semibold text-body transition-colors", active === t.id ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink")}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tabs.map((t) => (
        <div key={t.id} role="tabpanel" id={`panel-${t.id}`} aria-labelledby={`tab-${t.id}`} hidden={active !== t.id} className="eka-fade px-5 py-2">
          {t.content}
        </div>
      ))}
    </div>
  );
}

function ago(iso: string): string {
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (mins < 60) return `${Math.max(1, mins)}m ago`;
  if (mins < 1440) return `${Math.round(mins / 60)}h ago`;
  return `${Math.round(mins / 1440)}d ago`;
}

/** Buyers tab (S9): "Ama K. · Accra - 2 units · 2h ago". Buyers who opted out aren't listed. */
export function BuyersList({ campaignId, count }: { campaignId: string; count: number | null }) {
  const [rows, setRows] = useState<Array<{ display_name: string; units: number; joined_at: string; region?: string | null }> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    fetch(`/api/v1/shop/campaigns/${campaignId}/buyers/`, { headers: { Accept: "application/json" } })
      .then(async (r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: unknown) => live && setRows(Array.isArray(d) ? (d as typeof rows) : ((d as { results?: typeof rows }).results ?? [])))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [campaignId]);
  if (failed || (rows && rows.length === 0)) {
    return <p className="py-4 text-body text-secondary-text">{count ? `${count} buyer${count === 1 ? " has" : "s have"} joined this group so far.` : "Be one of the first to join this group."}</p>;
  }
  if (!rows) return <p className="py-4 text-body text-muted">Loading buyers…</p>;
  return (
    <ul>
      {rows.slice(0, 30).map((r, i) => (
        <li key={`${r.display_name}-${i}`} className="flex items-center justify-between gap-3 border-border-hairline border-b py-3 last:border-0">
          <span className="min-w-0 truncate text-body text-ink">
            {r.display_name}
            {r.region ? <span className="text-secondary-text"> · {r.region}</span> : null}
          </span>
          <span className="shrink-0 font-mono text-caption text-secondary-text" suppressHydrationWarning>
            {r.units} unit{r.units === 1 ? "" : "s"} · {ago(r.joined_at)}
          </span>
        </li>
      ))}
    </ul>
  );
}

/* ───────── Phone hero controls ───────── */

export function HeroButtons({ children }: { children?: ReactNode }) {
  const router = useRouter();
  const btn = "grid size-10 place-items-center rounded-btn bg-surface/95 text-ink shadow-sm backdrop-blur";
  return (
    <div className="absolute inset-x-0 top-0 flex items-center justify-between px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] lg:hidden">
      <button type="button" aria-label="Back" onClick={() => (window.history.length > 1 ? router.back() : router.push("/live"))} className={btn}>
        <ArrowLeft className="size-5" aria-hidden />
      </button>
      <div className="flex gap-2">{children}</div>
    </div>
  );
}
