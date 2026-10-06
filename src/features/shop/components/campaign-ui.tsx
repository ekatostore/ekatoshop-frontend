"use client";

import Link from "next/link";
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { cn } from "@/lib/cn";
import { cldResponsive } from "@/features/uploads/cloudinary";
import { useLite } from "@/lib/lite/lite-provider";

import { campaignBadge, cardTail, currentBand, ghs, isOpen, progressTone, tierBands, unitsLeft, type Badge, type Tone, dayMonth } from "../campaign-math";
import type { ShopCampaign } from "../types";

import { SaveButton } from "./save-button";

/* ───────── Clock ───────── */

/**
 * "Now" on the server's clock, ticking. Phones in the wild are often minutes
 * off; countdowns ("14:22:07 left") are corrected by the offset between the
 * server's render time and the device - unless it's implausible (stale page).
 */
export function useServerNow(serverNow: string, tickMs = 1000): Date {
  const offset = useRef<number | null>(null);
  const [now, setNow] = useState(() => new Date(serverNow));
  useEffect(() => {
    if (offset.current === null) {
      const o = Date.parse(serverNow) - Date.now();
      offset.current = Math.abs(o) > 5_000 && Math.abs(o) < 12 * 3_600_000 ? o : 0;
    }
    const tick = () => setNow(new Date(Date.now() + (offset.current ?? 0)));
    tick();
    const id = window.setInterval(tick, tickMs);
    return () => window.clearInterval(id);
  }, [serverNow, tickMs]);
  return now;
}

/* ───────── Primitives ───────── */

const CHIP: Record<Tone, string> = {
  warn: "bg-pill-warn text-pill-warn-fg",
  good: "bg-pill-good text-pill-good-fg",
  info: "bg-pill-info text-pill-info-fg",
  bad: "bg-pill-bad text-pill-bad-fg",
  neutral: "bg-pill-neutral text-pill-neutral-fg",
};
/** On a photo: a solid surface with the tone as text, so it reads over any image in both themes. */
const CHIP_OVERLAY: Record<Tone, string> = {
  warn: "bg-surface/95 text-signal-warn",
  good: "bg-surface/95 text-signal-good",
  info: "bg-surface/95 text-accent",
  bad: "bg-surface/95 text-danger",
  neutral: "bg-surface/95 text-secondary-text",
};

export function Chip({
  tone,
  children,
  className,
  mono = false,
  dot = true,
  overlay = false,
}: {
  tone: Tone;
  children: ReactNode;
  className?: string;
  mono?: boolean;
  /** Leading status dot. */
  dot?: boolean;
  /** Placed over a product photo. */
  overlay?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 font-semibold text-caption leading-none",
        mono && "font-mono tabular-nums",
        overlay ? cn(CHIP_OVERLAY[tone], "shadow-sm ring-1 ring-border-card backdrop-blur-sm") : CHIP[tone],
        className,
      )}
    >
      {dot ? <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full bg-current", tone === "warn" && "eka-pulse")} /> : null}
      {children}
    </span>
  );
}

/** Ticking status chip for a campaign. */
export function LiveBadge({ campaign, serverNow, style = "words", className, overlay = false }: { campaign: ShopCampaign; serverNow: string; style?: "words" | "clock"; className?: string; overlay?: boolean }) {
  const now = useServerNow(serverNow, style === "clock" ? 1000 : 30_000);
  const badge: Badge = campaignBadge(campaign, now, style);
  return (
    <Chip tone={badge.tone} mono={style === "clock" && badge.tone === "warn"} overlay={overlay} className={className}>
      <span suppressHydrationWarning>{badge.label}</span>
    </Chip>
  );
}

/** The ticked progress bar. `value` is committed/target (may exceed 1); fills in on first paint. */
export function ProgressTicks({ value, tone, className, highlightFrom }: { value: number; tone: "good" | "warn"; className?: string; highlightFrom?: number }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  const from = highlightFrom !== undefined ? Math.max(0, Math.min(1, highlightFrom)) * 100 : null;
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
      className={cn("relative h-2.5 w-full overflow-hidden rounded-[3px]", className)}
    >
      <div aria-hidden className="eka-ticks absolute inset-0 text-border" />
      <div aria-hidden className={cn("eka-ticks eka-grow absolute inset-y-0 left-0", tone === "good" ? "text-signal-good" : "text-signal-warn")} style={{ width: `${pct}%` }} />
      {from !== null && from < pct ? (
        <div aria-hidden className="eka-glow absolute inset-y-0 rounded-[2px] bg-signal-good/25" style={{ left: `${from}%`, width: `${pct - from}%` }} />
      ) : null}
    </div>
  );
}

/** Animates a number from `from` to `to` once (the confirmation's 78 → 80). Renders `to` without JS. */
export function CountUp({ to, from, durationMs = 900, className }: { to: number; from?: number; durationMs?: number; className?: string }) {
  const [value, setValue] = useState(to);
  useLayoutEffect(() => {
    if (from === undefined || from === to || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setValue(from);
    const start = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / durationMs);
      const eased = 1 - (1 - k) ** 3;
      setValue(Math.round(from + (to - from) * eased));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [from, to, durationMs]);
  return <span className={cn("tabular-nums", className)}>{value.toLocaleString("en-GH")}</span>;
}

/** Product photo, or the designs' hatched placeholder with a caption. */
/** Tile size by default; thumbnails pass sizes="96px" so phones fetch the 240px version. */
const TILE_SIZES = "(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw";

export function ProductImage({ campaign, className, caption = true, sizes = TILE_SIZES }: { campaign: ShopCampaign; className?: string; caption?: boolean; sizes?: string }) {
  const { lite } = useLite();
  const img = [...campaign.images].sort((a, b) => a.sort_order - b.sort_order)[0];
  if (img) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- Cloudinary resizes (cldResponsive); no Next loader configured
      <img {...cldResponsive(img.url, [240, 480, 720], { sizes, lite })} alt={campaign.product_title || campaign.title} loading="lazy" decoding="async" className={cn("h-full w-full bg-hatch object-cover", className)} />
    );
  }
  return (
    <div className={cn("eka-hatch relative flex h-full w-full items-end justify-center bg-background-modal", className)} aria-hidden>
      {caption ? <span className="mb-2 truncate px-2 font-mono text-[11px] text-muted">product shot - {campaign.product_title || campaign.title}</span> : null}
    </div>
  );
}

const joinHref = (c: ShopCampaign) => `/campaigns/${c.id}?join=1`;
const detailHref = (c: ShopCampaign) => `/campaigns/${c.id}`;

/** "Save 24%" against the local retail price - only when it's a real saving (≥ 5%). */
function savings(c: ShopCampaign, price: number | null | undefined): { pct: number; retail: number } | null {
  const retail = Number(c.retail_price_ghs);
  if (!price || !Number.isFinite(retail) || retail <= 0 || price >= retail) return null;
  const pct = Math.round(((retail - price) / retail) * 100);
  return pct >= 5 ? { pct, retail } : null;
}

/** The shared card surface: card border, soft shadow, a lift on hover and a ring for keyboard focus. */
const CARD = cn(
  "eka-rise group relative rounded-card border border-border-card bg-surface shadow-[0_1px_2px_rgb(15_28_51/0.05)]",
  "transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-border hover:shadow-md",
  "has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-accent has-[a:focus-visible]:ring-offset-2 has-[a:focus-visible]:ring-offset-background-mobile motion-reduce:hover:translate-y-0",
);

/* ───────── Desktop tile ───────── */

export function CampaignTile({ campaign: c, serverNow, index = 0 }: { campaign: ShopCampaign; serverNow: string; index?: number }) {
  const now = new Date(serverNow);
  const open = isOpen(c, now);
  const band = currentBand(c);
  const tail = cardTail(c, now);
  const save = open ? savings(c, band?.price) : null;
  return (
    <article className={cn(CARD, "flex flex-col overflow-hidden", !open && "bg-surface/70 hover:translate-y-0 hover:shadow-none")} style={{ "--i": Math.min(index, 8) } as CSSProperties}>
      <div className="relative aspect-[4/3] overflow-hidden border-border-hairline border-b bg-background-modal">
        <ProductImage campaign={c} className={cn("transition-transform duration-500 group-hover:scale-[1.04] motion-reduce:group-hover:scale-100", !open && "opacity-60 grayscale")} />
        <div className="absolute inset-x-2.5 top-2.5 flex items-start justify-between gap-2">
          {open ? <LiveBadge campaign={c} serverNow={serverNow} style="clock" overlay /> : <Chip tone="neutral" overlay>Closed</Chip>}
          <div className="flex items-start gap-1.5">
            {save ? (
              <Chip tone="good" overlay dot={false} className="bg-success-solid text-on-solid ring-0">
                Save {save.pct}%
              </Chip>
            ) : null}
            {/* Above the card's full-size link (z-[2]) so tapping it bookmarks instead of opening. */}
            <SaveButton campaignId={c.id} nextPath={detailHref(c)} className="relative z-[2]" />
          </div>
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex flex-col gap-1">
          {c.category_name ? <p className="truncate font-medium text-caption text-secondary-text">{c.category_name}</p> : null}
          <h3 className={cn("line-clamp-2 min-h-[2.5rem] font-bold text-body-lg leading-5", open ? "text-ink" : "text-secondary-text")}>
            <Link href={detailHref(c)} className="after:absolute after:inset-0 focus-visible:outline-none">
              {c.product_title || c.title}
            </Link>
          </h3>
        </div>
        <p className="flex items-baseline gap-2">
          <span className={cn("font-bold font-mono text-heading tabular-nums", open ? "text-ink" : "text-muted")}>{band ? ghs(band.price) : "-"}</span>
          {save ? <span className="font-mono text-caption text-muted tabular-nums line-through">{ghs(save.retail)}</span> : null}
        </p>
        {open ? (
          <>
            <div className="flex flex-col gap-1.5 rounded-box bg-background-modal px-3 py-2.5">
              <div className="flex items-center justify-between font-mono text-caption tabular-nums">
                <span className="font-semibold text-ink">
                  {c.committed_units} <span className="font-normal text-secondary-text">/ {c.moq_target} units</span>
                </span>
                <span className={cn("font-semibold", tail.tone === "good" ? "text-signal-good" : "text-signal-warn")} suppressHydrationWarning>
                  {tail.text}
                </span>
              </div>
              <ProgressTicks value={c.committed_units / Math.max(1, c.moq_target)} tone={progressTone(c)} />
            </div>
            <Link
              href={joinHref(c)}
              data-needs-network
              className="relative z-[1] mt-auto inline-flex h-10 items-center justify-center rounded-btn bg-primary font-semibold text-body text-primary-foreground transition-[background-color,transform] hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:translate-y-px"
            >
              Join pre-order
            </Link>
          </>
        ) : (
          <>
            <p className="text-body text-muted">
              {c.closed_at ? `Missed MOQ on ${dayMonth(c.closed_at)}. ` : ""}
              {c.failure_reason_public ?? "We’re gauging demand for a relaunch."}
            </p>
            <Link
              href={`${detailHref(c)}#notify`}
              className="relative z-[1] mt-auto inline-flex h-10 items-center justify-center rounded-btn border border-border bg-surface font-semibold text-body text-secondary-text hover:bg-background-modal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
            >
              Notify me
            </Link>
          </>
        )}
      </div>
    </article>
  );
}

/* ───────── Mobile row ───────── */

export function CampaignRow({ campaign: c, serverNow, index = 0, priceNote }: { campaign: ShopCampaign; serverNow: string; index?: number; priceNote?: string }) {
  const now = new Date(serverNow);
  const open = isOpen(c, now);
  const band = currentBand(c);
  const tone = progressTone(c);
  const left = unitsLeft(c);
  const bands = tierBands(c);
  const save = open ? savings(c, band?.price) : null;
  const note =
    priceNote ??
    (!band ? "" : band.state === "current" && bands.indexOf(band) === bands.length - 1 && bands.length > 1 ? "best tier" : bands.length > 1 ? `tier ${bands.indexOf(band) + 1} of ${bands.length}` : "");

  if (!open) {
    return (
      <article className={cn(CARD, "flex gap-3 bg-surface/70 p-3 hover:translate-y-0 hover:shadow-none")} style={{ "--i": Math.min(index, 8) } as CSSProperties}>
        <div className="size-[72px] shrink-0 overflow-hidden rounded-box border border-border-hairline opacity-60">
          <ProductImage campaign={c} caption={false} sizes="96px" />
        </div>
        <div className="flex min-w-0 flex-col gap-1.5">
          <Chip tone="neutral" className="w-fit">Closed · relaunching soon</Chip>
          <p className="truncate font-semibold text-body text-secondary-text">{c.product_title || c.title}</p>
          <Link href={`${detailHref(c)}#notify`} className="w-fit font-semibold text-accent text-caption hover:underline focus-visible:outline-none">
            Notify me when it reopens
          </Link>
        </div>
      </article>
    );
  }

  return (
    <article className={cn(CARD, "flex gap-3 p-3 active:bg-background-modal")} style={{ "--i": Math.min(index, 8) } as CSSProperties}>
      <div className="relative size-[84px] shrink-0 overflow-hidden rounded-box border border-border-hairline bg-background-modal">
        <ProductImage campaign={c} caption={false} sizes="96px" />
        {save ? <span className="absolute inset-x-0 bottom-0 bg-success-solid py-0.5 text-center font-semibold text-[10px] text-on-solid">Save {save.pct}%</span> : null}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Badge + bookmark on their own line, so the title gets the full width (on phones they left it 1-2 letters). */}
        <div className="flex items-center justify-between gap-2">
          <LiveBadge campaign={c} serverNow={serverNow} style="clock" className="shrink-0" />
          <SaveButton campaignId={c.id} nextPath={detailHref(c)} size="sm" className="relative z-[1] -my-1 bg-background-modal" />
        </div>
        <h3 className="mt-1 line-clamp-2 font-bold text-body text-ink leading-snug">
          <Link href={detailHref(c)} className="after:absolute after:inset-0 focus-visible:outline-none">
            {c.product_title || c.title}
          </Link>
        </h3>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="font-bold font-mono text-body-lg text-ink tabular-nums">{band ? ghs(band.price) : "-"}</span>
          {save ? <span className="font-mono text-caption text-muted tabular-nums line-through">{ghs(save.retail)}</span> : null}
          {note ? <span className="whitespace-nowrap text-caption text-muted">{note}</span> : null}
        </p>
        <ProgressTicks value={c.committed_units / Math.max(1, c.moq_target)} tone={tone} className="mt-2 h-2" />
        <p className="mt-1 font-mono text-caption text-secondary-text tabular-nums">
          <span className={cn("font-semibold", tone === "good" ? "text-signal-good" : "text-signal-warn")}>{c.committed_units}</span> of {c.moq_target} units
          {left > 0 ? ` · ${left} left` : c.buyers_count ? ` · ${c.buyers_count} joined` : ""}
        </p>
      </div>
    </article>
  );
}

/** Rows on phones, a 2–3-up grid from md. Extra blocks get their own slot per layout (no duplicated state). */
export function CampaignResults({
  campaigns,
  serverNow,
  gridClassName,
  afterMobile,
  afterDesktop,
}: {
  campaigns: ShopCampaign[];
  serverNow: string;
  gridClassName?: string;
  afterMobile?: ReactNode;
  afterDesktop?: ReactNode;
}) {
  return (
    <>
      <div className="flex flex-col gap-2.5 md:hidden">
        {campaigns.map((c, i) => (
          <CampaignRow key={c.id} campaign={c} serverNow={serverNow} index={i} />
        ))}
        {/* Keyed wrapper: a node passed in from a Server Component would otherwise be an unkeyed
            sibling of the mapped rows, which React 19 warns about ("Each child in a list…"). */}
        {afterMobile ? <Fragment key="after-mobile">{afterMobile}</Fragment> : null}
      </div>
      <div className={cn("hidden gap-4 md:grid md:grid-cols-2 xl:grid-cols-3", gridClassName)}>
        {campaigns.map((c, i) => (
          <CampaignTile key={c.id} campaign={c} serverNow={serverNow} index={i} />
        ))}
        {afterDesktop ? <Fragment key="after-desktop">{afterDesktop}</Fragment> : null}
      </div>
    </>
  );
}
