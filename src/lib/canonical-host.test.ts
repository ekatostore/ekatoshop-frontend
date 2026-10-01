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
