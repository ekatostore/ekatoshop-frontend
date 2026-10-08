import { describe, expect, it } from "vitest";

import { cleanCodes, countryOptions, regionOfTyped } from "./sms-countries";

describe("phone picker countries (from the Ops setting)", () => {
  it("cleans the setting: upper-case, real countries only, no repeats, Ghana as fallback", () => {
    expect(cleanCodes(["gh", " CN ", "GB", "gb", "XX"])).toEqual(["GH", "CN", "GB"]);
    expect(cleanCodes([])).toEqual(["GH"]);
  });

  it("puts Ghana first, then alphabetical, with names and dial codes", () => {
    const opts = countryOptions(["GB", "CN", "GH"]);
    expect(opts.map((o) => o.code)).toEqual(["GH", "CN", "GB"]);          // China, United Kingdom
    expect(opts[1]).toMatchObject({ name: "China", dial: "+86" });
  });

  it("keeps a saved number's country even if it was removed from the list", () => {
    expect(countryOptions(["GH"], "NG").map((o) => o.code)).toEqual(["GH", "NG"]);
  });

  it("reads the country of what's typed (local digits are Ghana)", () => {
    expect(regionOfTyped("24 551 7788")).toBe("GH");
    expect(regionOfTyped("+1 212 456 7890")).toBe("US");
    expect(regionOfTyped("+44 7400 123456")).toBe("GB");
  });
});
