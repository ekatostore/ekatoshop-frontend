import { describe, expect, it } from "vitest";

import { safeNext } from "./redirect";

describe("safeNext (where to go after signing in)", () => {
  it("keeps paths on this site", () => {
    expect(safeNext("/orders/123")).toBe("/orders/123");
    expect(safeNext("/account?tab=security#devices")).toBe("/account?tab=security#devices");
    expect(safeNext(undefined)).toBe("/");
    expect(safeNext(undefined, "staff")).toBe("/ops");
  });

  it("refuses every way of leaving the site", () => {
    for (const bad of ["//evil.com", "/\\evil.com", "/\t/evil.com", "/\n/evil.com", "/\r//evil.com",
                       "https://evil.com", "javascript:alert(1)", "/\u0000x", "/x\\y"]) {
      expect(safeNext(bad)).toBe("/");
    }
  });
});
