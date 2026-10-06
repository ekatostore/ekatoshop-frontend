import { describe, expect, it } from "vitest";

import type { ShopTier } from "@/features/shop/types";

import { nextTier } from "./next-tier";

const tier = (sequence: number, price: string, min: number, state: ShopTier["state"], unlock = 0): ShopTier => ({
  id: `t${sequence}`, label: `Tier ${sequence}`, sequence, unit_price_ghs: price, min_quantity: min, max_quantity: null, state, units_to_unlock: unlock,
});

describe("next cheaper tier", () => {
  it("names the next tier, the units still needed and the saving", () => {
    const n = nextTier([tier(1, "4250", 1, "current"), tier(2, "4100", 20, "upcoming", 3), tier(3, "3990", 50, "upcoming", 33)]);
    expect(n).toMatchObject({ units: 3, price: 4100, saving: 150 });
    expect(n!.progress).toBeGreaterThan(0.8);
  });

  it("says nothing at the cheapest tier", () => {
    expect(nextTier([tier(1, "4250", 1, "closed"), tier(2, "4100", 20, "current")])).toBeNull();
  });

  it("never promises a 'drop' that isn't cheaper", () => {
    expect(nextTier([tier(1, "4100", 1, "current"), tier(2, "4250", 20, "upcoming", 3)])).toBeNull();
  });
});
