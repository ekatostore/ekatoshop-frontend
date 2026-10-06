import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/** Load the real public/sw.js with a stand-in `self`, and test its rules. */
function loadSw() {
  const self: Record<string, unknown> = { addEventListener: () => undefined, location: { origin: "https://ekatostore.com" } };
  new Function("self", "caches", readFileSync(join(process.cwd(), "public/sw.js"), "utf8"))(self, {});
  return self.__eka as { cacheKind: (p: string) => "public" | "private" | null; savedHtml: (h: string, at: string) => string };
}

describe("offline reading: what the service worker saves", () => {
  const { cacheKind, savedHtml } = loadSw();

  it("saves public pages people browse", () => {
    for (const p of ["/", "/live", "/browse", "/install", "/categories/laptops", "/campaigns/abc", "/support/help/collect", "/terms"]) {
      expect(cacheKind(p)).toBe("public");
    }
  });

  it("saves private pages only in the private cache (wiped on sign-out)", () => {
    for (const p of ["/orders", "/orders/123", "/account", "/account/refunds", "/saved", "/notifications"]) {
      expect(cacheKind(p)).toBe("private");
    }
  });

  it("never saves checkout, sign-in, Ops, API, search or downloads", () => {
    for (const p of ["/checkout", "/login", "/signup", "/ops", "/ops/orders", "/api/v1/x", "/search", "/orders/1/receipt/download", "/campaigns/1/edit", "/dev/stress"]) {
      expect(cacheKind(p)).toBeNull();
    }
  });

  it("stamps a saved page with when it was saved", () => {
    expect(savedHtml("<html><head><title>x</title>", "2026-10-06T10:42:00Z")).toContain('<meta name="eka-offline-saved" content="2026-10-06T10:42:00Z">');
  });
});
