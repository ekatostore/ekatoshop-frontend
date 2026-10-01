import { describe, expect, it } from "vitest";

import { landedExample } from "./duty";
import { changedKeys, coerce, keysFor, settingKey, unknownKeys } from "./keys";

describe("settings keys", () => {
  it("coerces raw payload values to the key's type, falling back to the default", () => {
    const d = settingKey("campaign", "default_window_days")!;
    expect(coerce(d, "21")).toBe(21);
    expect(coerce(d, null)).toBe(14);
    expect(coerce(d, "x")).toBe(14);
    expect(coerce(settingKey("refund", "allow_partial")!, "true")).toBe(true);
    expect(coerce(settingKey("campaign", "default_tier_count")!, 3)).toBe("3");
  });

  it("sends only changed keys (partial merge), including nested objects", () => {
    expect(changedKeys({ a: 1, b: { tw: "x" } }, { a: 1, b: { tw: "y" } })).toEqual({ b: { tw: "y" } });
  });

  it("flags keys the backend schema doesn't list", () => {
    expect(unknownKeys("tax", new Set(["tax.vat_pct", "tin"]))).toHaveLength(keysFor("tax").length - 2);
    expect(unknownKeys("tax", null)).toEqual([]);
  });
});

describe("duty landed example", () => {
  it("reproduces the design: ₵1,000 CIF at 10% duty and 20% levies → ₵1,465", () => {
    expect(landedExample(1000, 10, 20, true)).toEqual({ duty: 100, levies: 220, freight: 145, landed: 1465 });
  });

  it("leaves duty out of landed cost when the class says so", () => {
    expect(landedExample(1000, 10, 20, false).landed).toBe(1365);
  });
});
