/**
 * The homepage's price-ladder demo: what a group buy costs at a given group
 * size. Pure so it can be tested; the tiers themselves live in content.ts.
 */

export interface LadderTier {
  /** Smallest group size this price applies to. */
  from: number;
  price: number;
}

export interface LadderState {
  index: number;
  price: number;
  saving: number;
  /** People still needed before the factory order can go out (0 once met). */
  toTarget: number;
  /** The next price drop, if there is one. */
  next: { price: number; needed: number } | null;
}

/** Tiers must be sorted by `from`, the first starting at 0 or 1. */
export function ladderAt(tiers: LadderTier[], people: number, opts: { target: number; shopPrice: number }): LadderState {
  let index = 0;
  for (let i = 0; i < tiers.length; i++) if (people >= (tiers[i]?.from ?? Infinity)) index = i;
  const tier = tiers[index] ?? { from: 0, price: opts.shopPrice };
  const upcoming = tiers[index + 1];
  return {
    index,
    price: tier.price,
    saving: Math.max(0, opts.shopPrice - tier.price),
    toTarget: Math.max(0, opts.target - people),
    next: upcoming ? { price: upcoming.price, needed: upcoming.from - people } : null,
  };
}

/** "1–59", "60–119", "120 or more". */
export function tierRange(tiers: LadderTier[], i: number): string {
  const t = tiers[i];
  if (!t) return "";
  const next = tiers[i + 1];
  const from = Math.max(1, t.from);
  return next ? `${from}–${next.from - 1}` : `${from} or more`;
}

export const cedis = (n: number) => `₵${Math.round(n).toLocaleString("en-GH")}`;

/** Ease-out for the one load animation: fast start, soft landing. */
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
