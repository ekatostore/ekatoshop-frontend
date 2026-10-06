import { describe, expect, it } from "vitest";

import { liteFromRequest, pollEvery } from "./lite";

describe("lite mode", () => {
  it("follows the cookie, else the browser's Save-Data header", () => {
    expect(liteFromRequest("1", null)).toBe(true);
    expect(liteFromRequest("0", "on")).toBe(false);         // the buyer chose Off
    expect(liteFromRequest(undefined, "on")).toBe(true);    // first visit, Data Saver on
    expect(liteFromRequest(undefined, null)).toBe(false);
  });

  it("slows background checks down", () => {
    expect(pollEvery(4000, false)).toBe(4000);
    expect(pollEvery(4000, true)).toBe(12000);
  });
});
