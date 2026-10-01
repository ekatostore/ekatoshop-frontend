import { describe, expect, it } from "vitest";

import { parseShareSlug } from "./share-link";

describe("share links", () => {
  it("parses the code and slug words", () => {
    expect(parseShareSlug("2044-hp-250-g9")).toEqual({ code: "2044", words: "hp 250 g9" });
    expect(parseShareSlug("2044")).toEqual({ code: "2044", words: "" });
    expect(parseShareSlug("hp-250")).toBeNull();
  });
});
