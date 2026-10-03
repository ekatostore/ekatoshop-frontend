import { describe, expect, it } from "vitest";

import { canonicalRedirect } from "./canonical-host";

const APP = "https://ekatostore.co";

describe("canonical host", () => {
  it("sends *.onrender.com to the same page on the real address", () => {
    expect(canonicalRedirect("ekatostore-web.onrender.com", "/ops/login", "?next=%2Fops", APP)).toBe(
      "https://ekatostore.co/ops/login?next=%2Fops",
    );
  });

  it("leaves the real address, the health check and onrender previews alone", () => {
    expect(canonicalRedirect("ekatostore.co", "/live", "", APP)).toBeNull();
    expect(canonicalRedirect("ekatostore-web.onrender.com", "/api/health", "", APP)).toBeNull();
    expect(canonicalRedirect("preview-1.onrender.com", "/", "", "https://preview-1.onrender.com")).toBeNull();
  });
});

describe("the previous domain, ekatostore.co", () => {
  const COM = "https://ekatostore.com";

  it("sends every old link to the same page on ekatostore.com", () => {
    expect(canonicalRedirect("ekatostore.co", "/campaigns/2041", "?ref=AMA", COM)).toBe("https://ekatostore.com/campaigns/2041?ref=AMA");
    expect(canonicalRedirect("www.ekatostore.co", "/live", "", COM)).toBe("https://ekatostore.com/live");
  });

  it("never redirects the address the site is configured on (safe to deploy before the switch)", () => {
    expect(canonicalRedirect("ekatostore.co", "/live", "", "https://ekatostore.co")).toBeNull();
    expect(canonicalRedirect("ekatostore.com", "/live", "", COM)).toBeNull();
  });

  it("leaves Render's health check alone", () => {
    expect(canonicalRedirect("ekatostore.co", "/api/health", "", COM)).toBeNull();
  });
});
