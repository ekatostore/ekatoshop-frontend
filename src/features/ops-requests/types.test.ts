import { describe, expect, it } from "vitest";

import { priceText } from "./components/demand-list";
import { parseTab } from "./types";

describe("ops requests", () => {
  it("parses the status tab, defaulting to what needs a decision", () => {
    expect(parseTab(undefined)).toBe("active");
    expect(parseTab("seeded")).toBe("seeded");
    expect(parseTab("nonsense")).toBe("active");
  });

  it("describes what buyers would pay", () => {
    expect(priceText({ avg: null, min: null, max: null, count: 0 })).toBe("No price given");
    expect(priceText({ avg: "950", min: "950", max: "950", count: 1 })).toBe("₵950");
    expect(priceText({ avg: "1000", min: "900", max: "1100", count: 3 })).toBe("₵900–1,100 · 3 offers");
  });
});
