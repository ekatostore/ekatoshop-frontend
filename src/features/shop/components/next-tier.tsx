import { ghs } from "@/features/shop/campaign-math";
import type { ShopTier } from "@/features/shop/types";

/**
 * "3 more units and the price drops to GHS 4,100 for everyone who joins after."
 * Honest to the tier rule: the price you join at is the price you pay, so a
 * cheaper tier helps people who join after it's reached - a reason to share.
 * Uses the server's tier states (units_to_unlock). Hidden at the cheapest tier.
 */
export function nextTier(tiers: ShopTier[]) {
  const current = tiers.find((t) => t.state === "current");
  const next = tiers
    .filter((t) => t.state === "upcoming" && (t.units_to_unlock ?? 0) > 0)
    .sort((a, b) => a.sequence - b.sequence)[0];
  if (!current || !next) return null;
  const now = Number(current.unit_price_ghs);
  const then = Number(next.unit_price_ghs);
  if (!(then < now)) return null;
  const units = next.units_to_unlock ?? 0;
  const span = Math.max(1, (next.min_quantity ?? units) - (current.min_quantity ?? 0));
  return { units, price: then, saving: now - then, progress: Math.min(1, Math.max(0, 1 - units / span)) };
}

export function NextTierNudge({ tiers }: { tiers: ShopTier[] }) {
  const n = nextTier(tiers);
  if (!n) return null;
  return (
    <div className="mt-1 rounded-box border border-[#f2b233]/40 bg-[#f2b233]/10 px-3 py-2.5">
      <p className="text-body text-ink">
        <span className="font-bold">
          {n.units} more unit{n.units === 1 ? "" : "s"}
        </span>{" "}
        and the price drops to <span className="whitespace-nowrap font-bold font-mono tabular-nums">{ghs(n.price)}</span>{" "}
        <span className="text-secondary-text">(save {ghs(n.saving)})</span> for everyone who joins after.
      </p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#f2b233]/20" aria-hidden>
        <div className="h-full rounded-full bg-[#f2b233]" style={{ width: `${Math.round(n.progress * 100)}%` }} />
      </div>
      <p className="mt-1.5 text-caption text-secondary-text">Share it - friends who join after that pay less.</p>
    </div>
  );
}
