import { describe, expect, it } from "vitest";

import { maskNational, refundEventText, slaTone, toRow, waitLabel } from "./inbox";

describe("inbox rows", () => {
  it("uses the API's summary when present", () => {
    const r = toRow({ id: "t", subject: "Refund for KG-09944", status: "open", created_at: "2026-09-15T09:00:00Z", customer: { id: "c1", full_name: "Ama Kyei", phone: "+233245517788" }, order: "o1", order_code: "KG-09944", refund: "r1", last_message: { preview: "Hi, my refund…", author_type: "customer", at: "2026-09-15T09:48:00Z" }, last_activity_at: "2026-09-15T09:48:00Z", unread_count: 2, waiting_since: "2026-09-15T09:48:00Z", assigned_to: null });
    expect(r).toMatchObject({ customer: { id: "c1", name: "Ama Kyei" }, orderCode: "KG-09944", refundId: "r1", unread: 2, previewAuthor: "customer", assignee: null });
  });
  it("derives preview and waiting-since from messages", () => {
    const r = toRow({
      id: "t", subject: "s", status: "open", created_at: "2026-09-15T09:00:00Z",
      messages: [
        { id: "1", author_type: "customer", body: "Hi", created_at: "2026-09-15T09:00:00Z" },
        { id: "2", author_type: "staff", body: "Looking now", created_at: "2026-09-15T09:05:00Z" },
        { id: "3", author_type: "customer", body: "Thanks, any news?", created_at: "2026-09-15T10:00:00Z" },
        { id: "4", author_type: "customer", body: "Hello?", created_at: "2026-09-15T11:00:00Z" },
      ],
    });
    expect(r.preview).toBe("Hello?");
    expect(r.waitingSince).toBe("2026-09-15T10:00:00Z");
    expect(r.assignee).toBeUndefined();
  });
});

describe("related records as objects", () => {
  it("reads order and refund whether the API sends an id or an object", () => {
    const r = toRow({ id: "t", subject: "s", status: "open", created_at: "2026-09-15T09:00:00Z", order: { id: "o1", code: "KG-09944" }, refund: { id: "r1", code: "RF-2210" }, customer: { id: "c1", full_name: "Ama" } });
    expect(r).toMatchObject({ orderId: "o1", orderCode: "KG-09944", refundId: "r1", refundCode: "RF-2210" });
    expect(`/ops/orders/${r.orderId}`).toBe("/ops/orders/o1");
    expect(toRow({ id: "t", subject: "s", status: "open", created_at: "2026-09-15T09:00:00Z", order: "o2", refund: null })).toMatchObject({ orderId: "o2", orderCode: null, refundId: null });
  });
});

describe("timing", () => {
  const now = new Date("2026-09-15T12:00:00Z");
  it("labels waits", () => {
    expect(["2026-09-15T11:59:40Z", "2026-09-15T11:48:00Z", "2026-09-15T09:55:00Z", "2026-09-12T12:00:00Z"].map((s) => waitLabel(s, now))).toEqual(["just now", "12m", "2h 5m", "3d"]);
  });
  it("colours against the reply promise", () => {
    expect([slaTone("2026-09-15T11:30:00Z", now, 120), slaTone("2026-09-15T10:20:00Z", now, 120), slaTone("2026-09-15T09:30:00Z", now, 120), slaTone("2026-09-15T09:30:00Z", now, null)]).toEqual(["ok", "due", "late", "ok"]);
  });
});

describe("refund events", () => {
  it("says what happened, with the number masked", () => {
    expect(maskNational("+233245517123")).toBe("024 •• •• 123");
    expect(refundEventText("manual_number", { newNumber: "0552109043", provider: "vod" })).toBe("Payout number updated · refund re-sent to Telecel 055 •• •• 043");
    expect(refundEventText("store_credit", { amount: "5400.00" })).toBe("₵5,400 added to your store credit");
    expect(refundEventText("retry", {})).toBe("Refund re-sent");
  });
});

describe("inbox rows from the staff inbox API", () => {
  it("reads the customer's name and photo, and the assignee's photo", () => {
    const r = toRow({
      id: "t",
      subject: "Delivery for KG-10472",
      status: "open",
      created_at: "2026-09-15T09:00:00Z",
      customer: { id: "c1", name: "Ama Kyei", phone: "+233245517788", avatar_url: "https://res.cloudinary.com/demo/image/upload/a.jpg" },
      assigned_to: { id: "s1", name: "Gifty Mensah", avatar_url: "https://res.cloudinary.com/demo/image/upload/g.jpg" },
    });
    expect(r.customer).toMatchObject({ name: "Ama Kyei", avatarUrl: "https://res.cloudinary.com/demo/image/upload/a.jpg" });
    expect(r.assignee).toMatchObject({ name: "Gifty Mensah", avatarUrl: "https://res.cloudinary.com/demo/image/upload/g.jpg" });
  });
});
