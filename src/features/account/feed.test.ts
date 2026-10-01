import { describe, expect, it } from "vitest";

import { ago, filterFeed, inferKind, toFeed } from "./feed";

const now = new Date("2026-09-15T12:00:00Z");

describe("feed from delivery logs", () => {
  it("merges one update sent on two channels and drops failed sends", () => {
    const rows = [
      { id: "1", channel: "sms", status: "sent", subject: "", body: "Target reached - your air fryer is ordered. Delivery est. 24 Oct.", created_at: "2026-09-15T10:00:00Z" },
      { id: "2", channel: "whatsapp", status: "sent", subject: "", body: "Target reached - your air fryer is ordered. Delivery est. 24 Oct.", created_at: "2026-09-15T10:01:00Z" },
      { id: "3", channel: "sms", status: "failed", subject: "x", body: "failed send", created_at: "2026-09-15T09:00:00Z" },
      { id: "4", channel: "sms", status: "sent", subject: "Dell Latitude group didn't fill - refunding ₵5,400", body: "Refund to MoMo by 15 Sep.", created_at: "2026-09-08T10:00:00Z", read_at: null },
    ];
    const feed = toFeed(rows);
    expect(feed.map((f) => f.kind)).toEqual(["moq_reached", "refund_queued"]);
    expect(feed[0]?.title).toBe("Target reached - your air fryer is ordered.");
    expect(feed[1]).toMatchObject({ category: "refunds", read_at: null });
    expect(filterFeed(feed, "refunds").length).toBe(1);
  });
  it("uses the backend's kind when it sends one", () => {
    const [item] = toFeed([{ id: "9", kind: "shipment_update", category: "orders", title: "Your towels cleared customs", body: "At Tema now.", created_at: "2026-09-14T10:00:00Z", read_at: null, link: { type: "order", id: "o1" } }]);
    expect(item).toMatchObject({ kind: "shipment_update", category: "orders", link: { type: "order", id: "o1" } });
  });
});

describe("words", () => {
  it("infers kinds like the designs' dots", () => {
    expect(inferKind("20 units left on your HP 250 G9 group")).toBe("units_left");
    expect(inferKind("Your towels cleared customs at Tema")).toBe("shipment_update");
    expect(inferKind("New group: Hisense 1.5HP AC at ₵2,150")).toBe("new_campaign");
  });
  it("says when", () => {
    expect(ago("2026-09-15T10:00:00Z", now)).toBe("2h ago");
    expect(ago("2026-09-14T09:00:00Z", now)).toBe("yesterday");
    expect(ago("2026-09-08T10:00:00Z", now)).toBe("8 Sep");
  });
});

describe("feedHref - tapping an update opens what it's about", () => {
  it("opens the exact conversation, order, campaign or refund", async () => {
    const { feedHref } = await import("./feed");
    expect(feedHref({ kind: "support_reply", link: { type: "ticket", id: "t-1" } })).toBe("/support/t-1");
    expect(feedHref({ kind: "shipment_update", link: { type: "order", id: "o-1" } })).toBe("/orders/o-1");
    expect(feedHref({ kind: "closing_soon", link: { type: "campaign", id: "c-1" } })).toBe("/campaigns/c-1");
    expect(feedHref({ kind: "refund_queued", link: { type: "refund", id: "r-1" } })).toBe("/account/refunds#refund-r-1");
  });

  it("falls back sensibly without a link", async () => {
    const { feedHref } = await import("./feed");
    expect(feedHref({ kind: "support_reply", link: null })).toBe("/support");
    expect(feedHref({ kind: "refund_completed", link: null })).toBe("/account/refunds");
    expect(feedHref({ kind: "moq_reached", link: null })).toBeNull();
  });

  it("keeps support replies from the backend feed as their own kind", () => {
    const [item] = toFeed([{ id: "f1", kind: "support_reply", category: "account", title: "Gifty replied", body: "It's at Tema", created_at: "2026-09-15T10:00:00Z", read_at: null, link: { type: "ticket", id: "t-9" } }]);
    expect(item?.kind).toBe("support_reply");
    expect(item?.link).toEqual({ type: "ticket", id: "t-9" });
  });
});
