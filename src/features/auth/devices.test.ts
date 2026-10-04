import { describe, expect, it } from "vitest";

import { otherDevices } from "./devices";

describe("otherDevices", () => {
  it("words small counts and pluralises", () => {
    expect(otherDevices(1)).toBe("One other device");
    expect(otherDevices(2)).toBe("Two other devices");
    expect(otherDevices(3, false)).toBe("three other devices");
    expect(otherDevices(12)).toBe("12 other devices");
  });
});
