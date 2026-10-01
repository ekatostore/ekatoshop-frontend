import Link from "next/link";

import { ghs, tierBands } from "@/features/shop/campaign-math";
import type { ShopCampaign } from "@/features/shop/types";

import { EXAMPLE_TICKET, LANDING } from "../content";
import type { Comparison } from "../data";
import { PriceLadder } from "./price-ladder";
import { Section } from "./section";

export function WhyCheaper({ featured, comparisons }: { featured: ShopCampaign | null; comparisons: Comparison[] }) {
  const c = LANDING.cheaper;
  const tiers = featured
    ? tierBands(featured).map((b) => ({ min: b.min, max: b.max, price: b.price }))
    : EXAMPLE_TICKET.tiers.map((t) => ({ min: t.min, max: t.max, price: t.price }));
  const shop = featured ? Number(featured.retail_price_ghs) || null : EXAMPLE_TICKET.shopPrice;
  const product = featured ? featured.product_title || featured.title : `${EXAMPLE_TICKET.title} (example)`;

  return (
    <Section id="why-cheaper" title={c.title} lead={c.lead}>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <PriceLadder tiers={tiers} shopPrice={shop} product={product} label={c.ladderLabel} />
        {comparisons.length ? (
          <div className="flex flex-col rounded-[16px] border border-lp-border bg-lp-surface p-6 lg:p-7">
            <h3 className="font-semibold text-[18px] text-lp-ink leading-[24px]">{c.compareTitle}</h3>
            <ul className="mt-4 flex flex-col divide-y divide-lp-border">
              {comparisons.map((x) => (
                <li key={x.id} className="flex items-center justify-between gap-4 py-3.5">
                  <Link href={`/campaigns/${x.id}`} className="min-w-0 truncate text-[15px] text-lp-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-marigold-fill">
                    {x.title}
                  </Link>
                  <span className="flex shrink-0 items-baseline gap-2.5 font-mono tabular-nums">
                    <span className="text-[13px] text-lp-faint line-through">{ghs(x.shop)}</span>
                    <span className="font-semibold text-[15px] text-lp-ink">{ghs(x.group)}</span>
                    <span className="w-11 text-right font-semibold text-[13px] text-lp-go">−{x.pct}%</span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-auto pt-4 text-[13px] text-lp-faint leading-[20px]">{c.compareNote}</p>
          </div>
        ) : null}
      </div>
    </Section>
  );
}
