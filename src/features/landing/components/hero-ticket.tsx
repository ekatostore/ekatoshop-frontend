import Link from "next/link";

import { bandRange, currentBand, ghs, tierBands } from "@/features/shop/campaign-math";
import { LiveBadge, ProductImage } from "@/features/shop/components/campaign-ui";
import type { ShopCampaign } from "@/features/shop/types";
import { cn } from "@/lib/cn";

import { EXAMPLE_TICKET } from "../content";

type Tier = { key: string; range: string; price: number; state: "closed" | "current" | "upcoming" };

/** The hero's centrepiece: a real live group buy as a frosted ticket. */
export function HeroTicket({ campaign, serverNow }: { campaign: ShopCampaign | null; serverNow: string }) {
  const example = !campaign;
  const committed = campaign ? campaign.committed_units : EXAMPLE_TICKET.committed;
  const target = campaign ? Math.max(1, campaign.moq_target) : EXAMPLE_TICKET.target;
  const pct = Math.min(100, Math.round((committed / target) * 100));
  const buyers = campaign ? (campaign.buyers_count ?? null) : EXAMPLE_TICKET.buyers;
  const tiers: Tier[] = campaign
    ? tierBands(campaign).map((b) => ({ key: b.tier.id, range: bandRange(b), price: b.price, state: b.state }))
    : EXAMPLE_TICKET.tiers.map((t, i) => ({
        key: String(i),
        range: t.max ? `${t.min}–${t.max}` : `${t.min}+`,
        price: t.price,
        state: i === 1 ? "current" : i === 0 ? "closed" : "upcoming",
      }));
  const now = campaign ? currentBand(campaign) : null;

  return (
    <article
      aria-label={example ? "Example group buy" : `Live group buy: ${campaign.product_title || campaign.title}`}
      className="relative rounded-[20px] border border-lp-border bg-lp-glass p-4 shadow-[0_1px_2px_rgb(11_19_36/0.04),0_24px_60px_-28px_rgb(11_19_36/0.35)] backdrop-blur-xl backdrop-saturate-150 sm:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-[12px] text-lp-muted">{example ? "Example group buy" : `Group buy ${campaign.code}`}</span>
        {campaign ? <LiveBadge campaign={campaign} serverNow={serverNow} style="clock" /> : <span className="font-mono text-[12px] text-lp-marigold">Closes in 14h</span>}
      </div>

      <div className="mt-3 aspect-[16/10] overflow-hidden rounded-[12px] border border-lp-border bg-lp-raised">
        {campaign ? (
          <ProductImage campaign={campaign} caption={false} sizes="(min-width: 1024px) 440px, 100vw" />
        ) : (
          <div className="grid size-full place-items-center font-mono text-[12px] text-lp-faint">Product photo</div>
        )}
      </div>

      <h3 className="mt-4 font-semibold text-[20px] text-lp-ink leading-[26px] tracking-[-0.01em]">{campaign ? campaign.product_title || campaign.title : EXAMPLE_TICKET.title}</h3>

      <ol aria-label="Price tiers" className="mt-3 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.min(tiers.length, 4)}, minmax(0, 1fr))` }}>
        {tiers.slice(0, 4).map((t) => (
          <li
            key={t.key}
            aria-current={t.state === "current" ? "true" : undefined}
            className={cn(
              "rounded-[10px] border px-2.5 py-2",
              t.state === "current" ? "border-transparent bg-lp-marigold-fill text-lp-harbour" : "border-lp-border bg-lp-surface/50 text-lp-muted",
            )}
          >
            <span className={cn("block font-mono font-semibold text-[15px] tabular-nums", t.state === "closed" && "line-through decoration-1")}>{ghs(t.price)}</span>
            <span className="block font-mono text-[11px] tabular-nums">{t.range} units</span>
          </li>
        ))}
      </ol>

      <div className="mt-4">
        <div className="h-2 overflow-hidden rounded-full bg-lp-raised" role="progressbar" aria-label="Units towards the target" aria-valuemin={0} aria-valuemax={target} aria-valuenow={committed}>
          <div className="lp-fill h-full rounded-full bg-lp-go" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-2 flex justify-between gap-3 font-mono text-[12px] text-lp-muted tabular-nums">
          <span>
            <span className="font-semibold text-lp-ink">{committed}</span> of {target} units
          </span>
          {buyers ? <span>{buyers} people joined</span> : null}
        </p>
      </div>

      {campaign ? (
        <Link
          href={`/campaigns/${campaign.id}?join=1`}
          data-umami-event="Landing CTA"
          data-umami-event-place="hero-ticket"
          className="mt-4 flex h-11 items-center justify-center rounded-[10px] bg-lp-ink font-semibold text-[15px] text-lp-bg transition-colors hover:bg-lp-ink/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-marigold-fill focus-visible:ring-offset-2 focus-visible:ring-offset-lp-surface"
        >
          Join at {now ? ghs(now.price) : "the current price"}
        </Link>
      ) : null}
    </article>
  );
}
