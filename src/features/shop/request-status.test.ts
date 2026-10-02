import { describe, expect, it } from "vitest";

import { linkHost, requestHint, requestStatus, requestSteps } from "./request-status";

describe("my requests", () => {
  it("tracks where a request stands", () => {
    expect(requestSteps("sourcing", false)).toEqual(["done", "current", "waiting"]);
    expect(requestSteps("no_supplier", false)).toEqual(["done", "stalled", "waiting"]);
    expect(requestSteps("sourcing", true)).toEqual(["done", "done", "done"]);
    expect(requestSteps("closed", true)).toEqual(["done", "off", "off"]);
  });

  it("explains it in one sentence", () => {
    expect(requestHint("sourcing", false, "31 Dec")).toContain("Kept until 31 Dec");
    expect(requestHint("open", true, null)).toContain("group buy is open");
    expect(requestHint("closed", false, null)).toBe("This request has closed.");
  });

  it("labels the status", () => {
    expect(requestStatus("sourcing", true).label).toBe("Group buy open");
    expect(requestStatus("closed", true).label).toBe("Closed");
  });

  it("shows only real web links", () => {
    expect(linkHost("https://www.apple.com/macbook-pro/")).toBe("apple.com");
    expect(linkHost("javascript:alert(1)")).toBeNull();
    expect(linkHost("not a link")).toBeNull();
  });
});
