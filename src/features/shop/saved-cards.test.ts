import { describe, expect, it } from "vitest";

import { savedView, splitSaved } from "./saved-cards";
import type { SavedCampaign, SavedCard } from "./types";

const NOW = new Date("2026-10-02T12:00:00Z");
const card = (over: Partial<SavedCard> = {}): SavedCard => ({
  id: "c1", code: "2041", status: "live", unit_price_ghs: "4250.00", committed_units: 12, moq_target: 20,
  deadline: "2026-10-14T20:00:00Z", closed_at: null, image_url: null, ...over,
});

describe("saved group buys", () => {
  it("shows an open group buy with its progress and closing date", () => {
    const v = savedView(card(), NOW);
    expect(v).toMatchObject({ open: true, label: "Live", tone: "good", pct: 60, units: "12 of 20 units", when: "Closes 14 Oct" });
  });

  it("says why it's no longer open", () => {
    expect(savedView(card({ status: "failed", closed_at: "2026-09-30T20:00:00Z" }), NOW)).toMatchObject({ open: false, label: "Didn’t reach target", when: "Closed 30 Sep" });
    expect(savedView(card({ deadline: "2026-09-01T00:00:00Z" }), NOW)).toMatchObject({ open: false, label: "Closed" });
    expect(savedView(null, NOW).label).toBe("Unavailable");
  });

  it("caps progress and lists still-open ones first", () => {
    expect(savedView(card({ committed_units: 30 }), NOW).pct).toBe(100);
    const rows: SavedCampaign[] = [
      { id: "s1", campaign: "a", campaign_title: "A", created_at: "2026-09-01", campaign_card: card({ status: "cancelled" }) },
      { id: "s2", campaign: "b", campaign_title: "B", created_at: "2026-09-02", campaign_card: card() },
    ];
    const { open, closed } = splitSaved(rows, NOW);
    expect(open.map((r) => r.id)).toEqual(["s2"]);
    expect(closed.map((r) => r.id)).toEqual(["s1"]);
  });
});
