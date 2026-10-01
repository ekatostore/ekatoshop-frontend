import { describe, expect, it } from "vitest";

import { toPesewas } from "@/lib/format/money";

import { closesLabel, currentBand, currentTierDisplay, shortCode, tierBands } from "./metrics";
import type { AdminTier } from "./types";

const tier = (seq: number, price: string, min: number | null, max: number | null): AdminTier => ({
  id: `t${seq}`, campaign: "c", label: `Tier ${seq}`, sequence: seq, unit_price_ghs: price, min_quantity: min, max_quantity: max,
});
const tiers = [tier(1, "4600.00", 1, 49), tier(2, "4250.00", 50, 99), tier(3, "3950.00", 100, null)];

describe("tier maths", () => {
  it("finds the band on sale", () => {
    expect(currentBand({ tiers, committed_units: 0 })?.index).toBe(1);
    expect(currentBand({ tiers, committed_units: 80 })?.index).toBe(2);
    expect(currentBand({ tiers, committed_units: 143 })?.index).toBe(3);
  });

  it("fills open bounds from neighbours", () => {
    const bands = tierBands([tier(1, "10", null, null), tier(2, "9", 20, null)]);
    expect(bands.map((b) => [b.from, b.to])).toEqual([[1, 19], [20, null]]);
  });

  it("labels the server's current tier by display index", () => {
    expect(currentTierDisplay({ tiers, current_tier: { id: "t2", sequence: 2, unit_price_ghs: "4250.00" } })).toEqual({
      id: "t2",
      index: 2,
      unitPrice: "4250.00",
    });
    expect(currentTierDisplay({ tiers, current_tier: null })).toBeNull();
    expect(currentTierDisplay({ tiers: [], current_tier: { id: "gone", sequence: 5, unit_price_ghs: "1.00" } })?.index).toBe(5);
  });
});

describe("helpers", () => {
  it("parses decimals to pesewas without float error", () => {
    expect(toPesewas("0.10") + toPesewas("0.20")).toBe(30);
    expect(toPesewas("4250.5")).toBe(425050);
    expect(toPesewas("-12.34")).toBe(-1234);
  });

  it("formats closing times", () => {
    const now = new Date("2026-09-15T09:00:00Z");
    expect(closesLabel("2026-09-15T23:19:00Z", now, false)).toEqual({ label: "14h 19m", tone: "urgent" });
    expect(closesLabel("2026-09-17T13:00:00Z", now, false)).toEqual({ label: "2d 04h", tone: "normal" });
    expect(closesLabel("2026-09-08T12:00:00Z", now, true).tone).toBe("closed");
  });

  it("shortens codes", () => expect(shortCode("CMP-2041")).toBe("2041"));
});
