import { describe, expect, it } from "vitest";

import { availability, clockLabel, mergeMessages, normalizeMessage, phoneDisplay, replyLine, searchHelp, ticketPill, withDays, type ChatMessage } from "./support-view";

const hours = { days: [1, 2, 3, 4, 5, 6], open: "08:00", close: "19:00" };

describe("contact", () => {
  it("formats phones and hours", () => {
    expect(phoneDisplay("233302901188")).toBe("030 290 1188");
    expect(phoneDisplay("0245517788")).toBe("024 551 7788");
    expect([clockLabel("08:00"), clockLabel("19:00"), clockLabel("19:30"), clockLabel("12:00")]).toEqual(["8am", "7pm", "7:30pm", "12pm"]);
    expect(replyLine(120, hours)).toBe("Replies within 2 hours, 8am–7pm.");
    expect(replyLine(null, null)).toBeNull();
  });
  it("knows when support is open, in Ghana time", () => {
    expect(availability(hours, new Date("2026-09-28T09:30:00Z"))).toEqual({ open: true, label: "Online now" }); // Monday
    expect(availability(hours, new Date("2026-09-28T06:00:00Z"))?.label).toBe("We’re back at 8am");
    expect(availability(hours, new Date("2026-09-28T20:00:00Z"))?.label).toBe("We’re back tomorrow at 8am");
    expect(availability(hours, new Date("2026-10-03T20:00:00Z"))?.label).toBe("We’re back Monday at 8am"); // Saturday night
    expect(availability(null, new Date())).toBeNull();
  });
  it("labels tickets", () => {
    expect([ticketPill("open").label, ticketPill("pending").label, ticketPill("resolved").tone]).toEqual(["Open", "Waiting for you", "good"]);
  });
});

describe("chat", () => {
  const msg = (id: string, body: string, at: string, extra: Partial<ChatMessage> = {}): ChatMessage => ({ id, kind: "text", author_type: "customer", body, created_at: at, ...extra });
  it("keeps a pending message until the server returns it", () => {
    const pending = msg("tmp-1", "Done, use 055 210 9043", "2026-09-15T09:52:00Z", { pending: true, client_id: "c1" });
    const server1 = [msg("a", "Hi", "2026-09-15T09:48:00Z")];
    expect(mergeMessages([pending], server1).map((m) => m.id)).toEqual(["a", "tmp-1"]);
    const server2 = [...server1, msg("b", "Done, use 055 210 9043", "2026-09-15T09:52:03Z")];
    expect(mergeMessages([pending], server2).map((m) => m.id)).toEqual(["a", "b"]);
  });
  it("normalises kinds and adds day separators", () => {
    expect(normalizeMessage({ id: "e", kind: "event", body: "Payout number updated", created_at: "2026-09-15T09:53:00Z" })).toMatchObject({ kind: "event", author_type: "system" });
    const items = withDays([msg("a", "x", "2026-09-14T10:00:00Z"), msg("b", "y", "2026-09-15T09:00:00Z")], new Date("2026-09-15T12:00:00Z"));
    expect(items.filter((i) => i.type === "day").map((i) => (i.type === "day" ? i.label : ""))).toEqual(["Yesterday", "Today"]);
  });
});

describe("help search", () => {
  const items = [
    { title: "Where is my delivery?", keywords: ["tracking", "parcel", "shipment"] },
    { title: "My refund hasn't arrived", keywords: ["money", "momo", "late"] },
    { title: "What is a group target (MOQ)?", keywords: ["minimum", "order"] },
  ];
  it("matches titles and keywords, needs every word", () => {
    expect(searchHelp(items, "parcel").map((i) => i.title)).toEqual(["Where is my delivery?"]);
    expect(searchHelp(items, "refund momo").length).toBe(1);
    expect(searchHelp(items, "refund parcel").length).toBe(0);
    expect(searchHelp(items, " ").length).toBe(0);
  });
});
