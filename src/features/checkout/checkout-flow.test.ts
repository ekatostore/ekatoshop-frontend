import { describe, expect, it } from "vitest";

import { nextScreen, paidWith, parseQuote, readConflict } from "./checkout-flow";

const rawQuote = {
  tier: { id: "t2", label: "Tier 2", unit_price_ghs: "4250.00" },
  quantity: 2, subtotal: "8500.00", delivery_fee: "80.00", duty_note: "Duty & clearing included", vat_included: true,
  wallet_applied: "0.00", total: "8580.00", amount_due: "8580.00", price_held_until: "2026-09-28T10:30:00Z", units_to_moq: 22,
};

describe("quote", () => {
  it("reads the server quote", () => {
    expect(parseQuote(rawQuote)).toMatchObject({ tierId: "t2", unitPrice: 4250, subtotal: 8500, deliveryFee: 80, total: 8580, amountDue: 8580, unitsToMoq: 22 });
    expect(parseQuote({ detail: "nope" })).toBeNull();
  });
});

describe("409s", () => {
  it("tier_changed names the new tier and price", () => {
    const c = readConflict({ code: "tier_changed", detail: "", body: { current_tier: { id: "t3", label: "Tier 3", unit_price_ghs: "3950.00" } } });
    expect(c.kind).toBe("tier_changed");
    expect(c.message).toContain("Tier 3 · GHS 3,950");
  });
  it("quote_changed carries the new quote", () => {
    const c = readConflict({ code: "quote_changed", detail: "", body: { quote: { ...rawQuote, amount_due: "8650.00", total: "8650.00" } } });
    expect(c.kind === "quote_changed" && c.quote?.amountDue).toBe(8650);
    expect(c.message).toContain("GHS 8,650");
  });
  it("maps hold expiry, unpayable orders and missing delivery", () => {
    expect(readConflict({ code: "price_hold_expired", detail: "" }).kind).toBe("hold_expired");
    expect(readConflict({ code: "order_not_payable", detail: "" }).kind).toBe("not_payable");
    expect(readConflict({ code: "delivery_required", detail: "" }).kind).toBe("delivery_required");
    expect(readConflict({ code: "rate_limited", detail: "Slow down" })).toEqual({ kind: "other", message: "Slow down" });
  });
});

describe("next payment screen", () => {
  it("routes MoMo charge states", () => {
    expect(nextScreen({ reference: "r", status: "pending", charge_status: "pay_offline" }, "momo")).toBe("prompt");
    expect(nextScreen({ reference: "r", status: "pending", charge_status: "send_otp" }, "momo")).toBe("otp");
    expect(nextScreen({ reference: "r", status: "failed", charge_status: "failed", display_text: "Insufficient funds" }, "momo")).toBe("failed");
  });
  it("routes card, transfer and wallet", () => {
    expect(nextScreen({ reference: "r", status: "pending", access_code: "ac" }, "card")).toBe("popup");
    expect(nextScreen({ transfer: { bank: "B", account_name: "N", account_number: "1", amount: "1", expires_at: "x" } }, "transfer")).toBe("transfer");
    expect(nextScreen({ status: "succeeded" }, "card")).toBe("done");
    expect(nextScreen({}, "card")).toBe("done");
  });
});

describe("receipt", () => {
  it("says what paid", () => {
    expect(paidWith({ method: "momo", provider: "mtn", masked_number: "+233245517788" })).toBe("MTN Mobile Money · 024 551 7788");
    expect(paidWith({ method: "card", card_last4: "4242" })).toBe("Card •••• 4242");
    expect(paidWith({ method: "transfer" })).toBe("Bank transfer");
    expect(paidWith(null)).toBeNull();
  });
});
