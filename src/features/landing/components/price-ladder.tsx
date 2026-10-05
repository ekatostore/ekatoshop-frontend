"use client";

import { type CSSProperties, useId, useState } from "react";

import { ghs } from "@/features/shop/campaign-math";
import { cn } from "@/lib/cn";

export interface LadderTier {
  min: number;
  max: number | null;
  price: number;
}

/**
 * Drag the group size and watch the price step down - the mechanic behind
 * every saving, shown with a real campaign's tiers when one is live.
 */
export function PriceLadder({ tiers, shopPrice, product, label }: { tiers: LadderTier[]; shopPrice: number | null; product: string; label: string }) {
  const sorted = [...tiers].sort((a, b) => a.min - b.min);
  const last = sorted[sorted.length - 1];
  const max = Math.max(20, (last?.min ?? 0) + Math.max(20, Math.round((last?.min ?? 20) * 0.25)));
  const [n, setN] = useState(Math.max(1, sorted[1]?.min ?? Math.round(max / 2)));
  const id = useId();
  const active = [...sorted].reverse().find((t) => n >= t.min) ?? sorted[0];
  const price = active?.price ?? 0;
  const saving = shopPrice && shopPrice > price ? Math.round(((shopPrice - price) / shopPrice) * 100) : null;

  return (
    <div className="flex h-full min-w-0 flex-col rounded-[16px] border border-lp-border bg-lp-surface p-5 sm:p-6 lg:p-7">
      <p className="text-[15px] text-lp-muted">{product}</p>
      {/* Wraps on phones: the saving drops under the price instead of pushing the card wider than the screen. */}
      <p className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <output htmlFor={id} className="font-mono font-semibold text-[32px] text-lp-ink leading-[38px] tracking-[-0.01em] tabular-nums sm:text-[40px] sm:leading-[44px]">
          {ghs(price)}
        </output>
        {/* Phones: always under the price (beside it, it became a one-word-wide column). */}
        {saving ? <span className="basis-full font-semibold text-[15px] text-lp-go sm:basis-auto">{saving}% below the shop price</span> : null}
      </p>

      <label htmlFor={id} className="mt-8 flex items-baseline justify-between text-[15px] text-lp-muted">
        <span>{label}</span>
        <span className="font-mono font-semibold text-lp-ink tabular-nums">{n}</span>
      </label>
      <input
        id={id}
        type="range"
        min={1}
        max={max}
        step={1}
        value={n}
        onChange={(e) => setN(Number(e.target.value))}
        aria-valuetext={`${n} people, ${ghs(price)} each`}
        className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-full bg-lp-raised accent-lp-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-marigold-fill focus-visible:ring-offset-4 focus-visible:ring-offset-lp-surface"
      />

      {/* Up to 2 tiers per row on phones, 4 from small tablets up (counts via CSS variables so the breakpoint can switch them). */}
      <ol
        aria-label="Price tiers"
        className="mt-6 grid grid-cols-[repeat(var(--tc-m),minmax(0,1fr))] gap-2 sm:grid-cols-[repeat(var(--tc),minmax(0,1fr))]"
        style={{ "--tc-m": Math.min(sorted.length, 2), "--tc": Math.min(sorted.length, 4) } as CSSProperties}
      >
        {sorted.slice(0, 4).map((t) => {
          const on = t === active;
          return (
            <li key={t.min} className={cn("rounded-[10px] border px-3 py-2.5 transition-colors", on ? "border-transparent bg-lp-marigold-fill text-lp-harbour" : "border-lp-border text-lp-muted")}>
              <span className="block font-mono font-semibold text-[15px] tabular-nums">{ghs(t.price)}</span>
              <span className="block font-mono text-[11px] tabular-nums">{t.max ? `${t.min}–${t.max}` : `${t.min}+`} people</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
