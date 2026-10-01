import { describe, expect, it } from "vitest";

import { easeOutCubic, ladderAt, tierRange } from "./ladder";

const tiers = [{ from: 0, price: 4900 }, { from: 60, price: 4250 }, { from: 120, price: 3890 }];
const opts = { target: 40, shopPrice: 5600 };

describe("price ladder", () => {
  it("prices by group size", () => {
    expect(ladderAt(tiers, 12, opts)).toEqual({ index: 0, price: 4900, saving: 700, toTarget: 28, next: { price: 4250, needed: 48 } });
    expect(ladderAt(tiers, 84, opts)).toMatchObject({ index: 1, price: 4250, saving: 1350, toTarget: 0, next: { price: 3890, needed: 36 } });
    expect(ladderAt(tiers, 60, opts).index).toBe(1);
    expect(ladderAt(tiers, 150, opts)).toMatchObject({ index: 2, price: 3890, next: null });
  });
  it("labels the rungs", () => {
    expect([0, 1, 2].map((i) => tierRange(tiers, i))).toEqual(["1–59", "60–119", "120 or more"]);
  });
  it("eases in range", () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(2)).toBe(1);
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5);
  });
});
