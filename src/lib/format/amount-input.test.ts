import { describe, expect, it } from "vitest";

import { cleanAmount, cleanAmountOnChange, isAmount } from "./amount-input";

describe("amounts as typed", () => {
  it("drops thousands separators, spaces and currency marks", () => {
    expect(cleanAmount("24,999")).toBe("24999");
    expect(cleanAmount("¥ 24,999.00")).toBe("24999.00");
    expect(cleanAmount("24 999")).toBe("24999");
    expect(cleanAmount("CNY 1,250.5")).toBe("1250.5");
    expect(cleanAmount(undefined)).toBe("");
  });

  it("still spots real mistakes", () => {
    expect(isAmount(cleanAmount("24,999"))).toBe(true);
    expect(isAmount("24.999.00")).toBe(false);
    expect(isAmount("12.345")).toBe(false);
    expect(isAmount("abc")).toBe(false);
  });
});

describe("cleaning as you type", () => {
  it("removes separators and percent signs, keeping the cursor in place", () => {
    const el = document.createElement("input");
    el.value = "24,999%";
    el.setSelectionRange(3, 3); // after "24,"
    let seen = "";
    cleanAmountOnChange((e: { target: HTMLInputElement }) => {
      seen = e.target.value;
    })({ target: el });
    expect(seen).toBe("24999");
    expect(el.value).toBe("24999");
    expect(el.selectionStart).toBe(2); // still after "24"
  });

  it("leaves clean text alone", () => {
    const el = document.createElement("input");
    el.value = "1250.50";
    cleanAmountOnChange()({ target: el });
    expect(el.value).toBe("1250.50");
  });
});
