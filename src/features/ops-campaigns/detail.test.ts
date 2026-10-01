import { describe, expect, it } from "vitest";

import { toDetailStats } from "./detail";
import type { CampaignAdmin, CampaignStats } from "./types";

const now = new Date("2026-09-15T10:00:00Z");

const campaign = {
  id: "c1",
  code: "CMP-2044",
  status: "live",
  committed_units: 80,
  moq_target: 100,
  deadline: "2026-09-18T12:00:00Z",
  held_ghs: "340000.00",
  participants_count: 41,
  current_tier: { id: "t2", sequence: 2, unit_price_ghs: "4250.00" },
  tiers: [],
} as unknown as CampaignAdmin;

const days = Array.from({ length: 14 }, (_, i) => {
  const d = new Date(Date.UTC(2026, 8, 5 + i));
  return { date: d.toISOString().slice(0, 10), units: i < 11 ? 3 : 0 };
});

const stats: CampaignStats = {
  participants: 41,
  avg_units_per_buyer: "1.95",
  held_ghs: "340000.00",
  projected_units_at_close: 104,
  blended_margin_pct: "19.4",
  tiers: [
    { tier_id: "t2", sequence: 2, unit_price_ghs: "4250.00", units: 31 },
    { tier_id: "t1", sequence: 1, unit_price_ghs: "4600.00", units: 49 },
    { tier_id: "t3", sequence: 3, unit_price_ghs: "3950.00", units: 0 },
  ],
  daily_commitments: days,
  latest: [{ customer_name: "Ama Kyei", units: 2, created_at: "2026-09-15T09:58:00Z" }],
};

describe("toDetailStats", () => {
  const view = toDetailStats(campaign, stats, now);

  it("orders tiers and marks the one on sale", () => {
    expect(view.tiers.map((t) => [t.label, t.state])).toEqual([
      ["Tier 1", "past"],
      ["Tier 2", "now"],
      ["Tier 3", "future"],
    ]);
  });

  it("keeps server figures as-is", () => {
    expect(view.avgUnits).toBe("1.95");
    expect(view.blendedMarginPct).toBe("19.4");
    expect(view.projectedAtClose).toBe(104);
  });

  it("draws days after today as forecast from the server projection", () => {
    const future = view.days.filter((d) => d.kind === "forecast");
    expect(future.map((d) => d.date)).toEqual(["2026-09-16", "2026-09-17", "2026-09-18"]);
    expect(future.every((d) => d.units > 0)).toBe(true);
    expect(view.window.endIsClose).toBe(true);
    expect(view.window.todayIndex).toBe(10);
  });

  it("hides projection and margin when absent or closed", () => {
    const closed = toDetailStats({ ...campaign, status: "failed" }, { ...stats, blended_margin_pct: "" }, now);
    expect(closed.projectedAtClose).toBeNull();
    expect(closed.blendedMarginPct).toBeNull();
    expect(closed.days.some((d) => d.kind === "forecast")).toBe(false);
  });
});
