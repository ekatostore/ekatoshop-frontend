import { beforeEach, describe, expect, it } from "vitest";

import { moveLegacyKey } from "./legacy-keys";

describe("moveLegacyKey (Ekatoshop → Ekatostore rename)", () => {
  beforeEach(() => window.localStorage.clear());

  it("carries a saved value over to the new key and removes the old one", () => {
    window.localStorage.setItem("ekatoshop.drafts", '{"state":{"campaign":{"title":"HP 250 G9"}},"version":1}');
    moveLegacyKey("ekatoshop.drafts", "ekatostore.drafts");
    expect(window.localStorage.getItem("ekatostore.drafts")).toBe('{"state":{"campaign":{"title":"HP 250 G9"}},"version":1}');
    expect(window.localStorage.getItem("ekatoshop.drafts")).toBeNull();
  });

  it("never overwrites a newer value already under the new key", () => {
    window.localStorage.setItem("ekatoshop.ui", "old");
    window.localStorage.setItem("ekatostore.ui", "new");
    moveLegacyKey("ekatoshop.ui", "ekatostore.ui");
    expect(window.localStorage.getItem("ekatostore.ui")).toBe("new");
    expect(window.localStorage.getItem("ekatoshop.ui")).toBeNull();
  });

  it("does nothing when there's nothing to move", () => {
    moveLegacyKey("ekatoshop.ops-filters", "ekatostore.ops-filters");
    expect(window.localStorage.getItem("ekatostore.ops-filters")).toBeNull();
  });
});
