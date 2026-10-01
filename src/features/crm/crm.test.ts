import { describe, expect, it } from "vitest";

import type { Refund } from "@/features/ops-money/types";
import type { AdminOrder } from "@/features/ops-orders/types";
import type { CampaignAdmin } from "@/features/ops-campaigns/types";

import { campaignOption, paymentMethods, quote } from "./place-order";
import { activity, addresses, badges, lifetime, payMethod } from "./profile";
import type { CustomerDetail } from "./types";

const camp = {
  id: "x", code: "CMP-2041", title: "HP", product_title: "HP 250 G9", committed_units: 80, moq_target: 100, per_buyer_cap: 3, status: "live",
  tiers: [
    { id: "t1", campaign: "x", label: "T1", sequence: 1, unit_price_ghs: "4500.00", min_quantity: 1, max_quantity: 50 },
    { id: "t2", campaign: "x", label: "T2", sequence: 2, unit_price_ghs: "4250.00", min_quantity: 51, max_quantity: 100 },
    { id: "t3", campaign: "x", label: "T3", sequence: 3, unit_price_ghs: "3950.00", min_quantity: 101, max_quantity: null },
  ],
} as unknown as CampaignAdmin;

describe("place order", () => {
  it("labels the campaign like the design", () => {
    expect(campaignOption(camp)).toBe("#2041 HP 250 G9 · 80/100 · T2 ₵4,250");
  });
  it("prices at the tier on sale, adds delivery once, respects the buyer cap", () => {
    expect(quote(camp, 1, "80.00")).toEqual({ tierIndex: 2, unit: 425000, lines: 425000, delivery: 8000, total: 433000, max: 3 });
    expect(quote(camp, 9, null).lines).toBe(425000 * 3);
  });
});

const cust = { id: "c", phone: "0552109043", created_at: "2026-03-14T09:00:00", order_count: 2, lifetime_value: "0", held_funds: "8580.00", phone_verified: true, orders_by_status: {}, referral_code: "X" } as unknown as CustomerDetail;
const orders = [
  {
    id: "o1", code: "KG-10472", customer: "c", campaign_code: "CMP-2041", quantity: 2, total_amount: "8580.00", status: "awaiting_moq", escrow_state: "held", created_at: "2026-09-11T14:02:00", delivery_fee: "80.00",
    ship_to_snapshot: { line1: "Flat 4, Adjiringanor Rd", area: "East Legon", city: "Accra" },
    payments: [{ id: "p1", channel: "mobile_money", amount: "8580.00", status: "success", paid_at: "2026-09-11T14:03:00", created_at: "2026-09-11T14:03:00", provider: "MTN MoMo" }],
  },
  {
    id: "o2", code: "KG-09944", customer: "c", campaign_code: "CMP-1961", quantity: 1, total_amount: "2150.00", status: "cancelled", cancel_reason: "Campaign failed", escrow_state: "refunded", created_at: "2026-08-09T10:00:00", payments: [],
    ship_to_snapshot: { line1: "Flat 4, Adjiringanor Rd", area: "East Legon", city: "Accra" },
  },
] as unknown as AdminOrder[];
const refunds = [{ id: "r", code: "RF-1", order: "o2", order_code: "KG-09944", amount: "2150.00", status: "completed", completed_at: "2026-08-12T09:14:00", created_at: "2026-08-10T00:00:00", sla_due_at: "" }] as unknown as Refund[];

describe("customer profile", () => {
  it("derives lifetime figures; campaign failures aren't buyer cancellations", () => {
    expect(lifetime(cust, orders, refunds)).toEqual({ orders: 2, spent: 858000, held: 858000, refunded: 215000, cancelledByBuyer: 0, cancelRate: 0 });
  });
  it("badges repeat buyers and verified numbers", () => {
    expect(badges(cust).map((b) => b.label)).toEqual(["Repeat buyer", "Verified number"]);
  });
  it("lists activity newest first and ends with account creation", () => {
    const a = activity(cust, orders, refunds).map((x) => x.text);
    expect(a[0]).toBe("Payment ₵8,580 held · MTN MoMo - 11 Sep, 14:03");
    expect(a[1]).toBe("Joined campaign #2041 · 2 units - 11 Sep, 14:02");
    expect(a).toContain("Refund ₵2,150 paid for KG-09944 - 12 Aug, 09:14");
    expect(a.at(-1)).toBe("Account created - 14 Mar 2026");
  });
  it("dedupes addresses from ship-to snapshots and finds the pay method", () => {
    const ad = addresses(cust, orders);
    expect(ad).toHaveLength(1);
    expect(ad[0]).toMatchObject({ line1: "Flat 4, Adjiringanor Rd", city: "Accra", is_default: true, delivery_fee: "80.00" });
    expect(payMethod(cust, orders)).toEqual({ provider: "MTN MoMo", number: null });
  });
});

describe("staff payment methods", () => {
  it("lets Owner/Finance record MoMo or cash", () => {
    expect(paymentMethods(true)).toEqual({ allowed: ["momo", "cash", "payment_link"], initial: "momo" });
  });
  it("limits everyone else to a payment link", () => {
    expect(paymentMethods(false)).toEqual({ allowed: ["payment_link"], initial: "payment_link" });
  });
});
