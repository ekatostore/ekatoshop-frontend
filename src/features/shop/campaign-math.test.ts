import { describe, expect, it } from "vitest";

import { campaignBadge, cardTail, clock, currentBand, deliveryFee, localQuote, momoProvider, nationalPhone, percent, progressTone, tierBands, words } from "./campaign-math";

const tiers = [
  { id: "t1", label: "Tier 1", sequence: 1, unit_price_ghs: "4600.00", min_quantity: 1, max_quantity: 49 },
  { id: "t2", label: "Tier 2", sequence: 2, unit_price_ghs: "4250.00", min_quantity: 50, max_quantity: 99 },
  { id: "t3", label: "Tier 3", sequence: 3, unit_price_ghs: "3950.00", min_quantity: 100, max_quantity: null },
];
const now = new Date("2026-09-15T12:00:00Z");
const base = { tiers, moq_target: 100, status: "live" as const, deadline: "2026-09-16T02:22:00Z", per_buyer_cap: 5 };

describe("tier bands (campaign-wide)", () => {
  it("puts the campaign in the band its committed units fall in", () => {
    const b = tierBands({ ...base, committed_units: 78 });
    expect(b.map((x) => x.state)).toEqual(["closed", "current", "upcoming"]);
    expect(b[2]?.unitsToUnlock).toBe(22);
    expect(currentBand({ ...base, committed_units: 78 })?.price).toBe(4250);
  });
  it("handles the edges: nothing committed, exactly on a boundary, past the top", () => {
    expect(currentBand({ ...base, committed_units: 0 })?.tier.id).toBe("t1");
    expect(currentBand({ ...base, committed_units: 99 })?.tier.id).toBe("t2");
    expect(currentBand({ ...base, committed_units: 100 })?.tier.id).toBe("t3");
    expect(currentBand({ ...base, committed_units: 143 })?.tier.id).toBe("t3");
  });
  it("trusts the backend's current tier when it sends one", () => {
    expect(currentBand({ ...base, committed_units: 78, current_tier_id: "t3" })?.tier.id).toBe("t3");
  });
});

describe("progress and badges", () => {
  it("colours like the designs: 78% green, 73% amber, over-target green", () => {
    expect(progressTone({ ...base, committed_units: 78 })).toBe("good");
    expect(progressTone({ ...base, moq_target: 120, committed_units: 88 })).toBe("warn");
    expect(progressTone({ ...base, committed_units: 143 })).toBe("good");
    expect(percent({ moq_target: 100, committed_units: 143 })).toBe(143);
  });
  it("labels closing, reached, days-left and closed", () => {
    expect(campaignBadge({ ...base, committed_units: 78 }, now)).toEqual({ label: "Closes in 14h 22m", tone: "warn" });
    expect(campaignBadge({ ...base, committed_units: 78 }, now, "clock").label).toBe("14:22:00 left");
    expect(campaignBadge({ ...base, committed_units: 143 }, now).label).toBe("MOQ reached");
    expect(campaignBadge({ ...base, committed_units: 61, deadline: "2026-09-19T15:00:00Z" }, now).label).toBe("4d 03h left");
    expect(campaignBadge({ ...base, committed_units: 61, deadline: "2026-09-10T00:00:00Z" }, now).label).toBe("Closed");
  });
  it("tails: units left before MOQ, time open after", () => {
    expect(cardTail({ ...base, committed_units: 92 }, now)).toEqual({ text: "8 left", tone: "good" });
    expect(cardTail({ ...base, committed_units: 143, deadline: "2026-09-17T13:00:00Z" }, now).text).toBe("open 2d");
  });
  it("formats time", () => {
    expect(clock(6 * 3600e3 + 14 * 60e3 + 52e3)).toBe("06:14:52");
    expect(words(9 * 86400e3 + 2 * 3600e3)).toBe("9d 02h");
  });
});

describe("money and phones", () => {
  it("quotes like the join sheet: 2 × 4,250 + medium to Greater Accra 90 = 8,590", () => {
    expect(localQuote({ ...base, committed_units: 78 }, 2, "Greater Accra")).toMatchObject({ unitPrice: 4250, subtotal: 8500, delivery: 90, total: 8590 });
    expect(deliveryFee("Ashanti")).toBe(180);                         // medium, rest of Ghana
    expect(deliveryFee("Greater Accra", "large")).toBe(300);          // size matters
    expect(deliveryFee("Ashanti", "xl")).toBe(0);                     // pickup only
  });
  it("detects the MoMo network from the number", () => {
    expect(momoProvider("024 551 7788")).toBe("mtn");
    expect(momoProvider("+233205517788")).toBe("vod");
    expect(momoProvider("0265517788")).toBe("atl");
    expect(momoProvider("0305517788")).toBeNull();
    expect(nationalPhone("+233245517788")).toBe("024 551 7788");
  });
});
