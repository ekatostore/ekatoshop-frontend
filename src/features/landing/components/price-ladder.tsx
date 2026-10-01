"use client";

import { useId, useState } from "react";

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
    <div className="flex h-full flex-col rounded-[16px] border border-lp-border bg-lp-surface p-6 lg:p-7">
      <p className="text-[15px] text-lp-muted">{product}</p>
      <p className="mt-1 flex items-baseline gap-3">
        <output htmlFor={id} className="font-mono font-semibold text-[40px] text-lp-ink leading-[44px] tracking-[-0.01em] tabular-nums">
          {ghs(price)}
        </output>
        {saving ? <span className="font-semibold text-[15px] text-lp-go">{saving}% below the shop price</span> : null}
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

      <ol aria-label="Price tiers" className="mt-6 grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(sorted.length, 4)}, minmax(0, 1fr))` }}>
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
