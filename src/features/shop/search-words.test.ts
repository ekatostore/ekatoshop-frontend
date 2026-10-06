import { describe, expect, it } from "vitest";

import { contains, correctQuery, vocabularyOf, wordMatches } from "./search-words";

const hay = (s: string) => s.toLowerCase();

describe("smarter search words", () => {
  it("local words find each other", () => {
    expect(wordMatches(hay("Hisense Refrigerator 150L"), "fridge")).toBe(true);
    expect(wordMatches(hay("Midea Split Air Conditioner"), "aircon")).toBe(true);
    expect(wordMatches(hay("Samsung Galaxy A15 Mobile Phone"), "smartphone")).toBe(true);
    expect(wordMatches(hay("Hisense Refrigerator"), "fridges")).toBe(true);     // plural
  });

  it("short words match whole words only", () => {
    expect(contains(hay("Apple MacBook Air"), "ac")).toBe(false);
    expect(contains(hay("Midea AC 1.5HP"), "ac")).toBe(true);
    expect(contains(hay('Samsung 55" Smart TV'), "tv")).toBe(true);
  });

  it("fixes typos against the words on the shop, and leaves good words alone", () => {
    const vocab = vocabularyOf(["Hisense Refrigerator 150L", "HP 250 G9 Laptop"]);
    expect(correctQuery("refrigirator", vocab)).toBe("refrigerator");
    expect(correctQuery("lapto", vocab)).toBe("laptop");
    expect(correctQuery("hisense", vocab)).toBeNull();
    expect(correctQuery("hp 250", vocab)).toBeNull();
  });
});
