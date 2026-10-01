import { describe, expect, it } from "vitest";

import { ownSiteHref } from "./site-url";

describe("ownSiteHref", () => {
  it("turns our own absolute URLs into paths so they follow the environment", () => {
    expect(ownSiteHref("https://ekatostore.co/terms")).toBe("/terms");
    expect(ownSiteHref("https://www.ekatostore.co/refund-policy#cancel")).toBe("/refund-policy#cancel");
    expect(ownSiteHref("http://localhost:3000/terms?v=2", "http://localhost:3000")).toBe("/terms?v=2");
  });

  it("leaves other sites, relative paths and blanks alone", () => {
    expect(ownSiteHref("https://docs.google.com/document/d/abc")).toBe("https://docs.google.com/document/d/abc");
    expect(ownSiteHref("/terms")).toBe("/terms");
    expect(ownSiteHref("")).toBeNull();
    expect(ownSiteHref(null)).toBeNull();
  });
});
