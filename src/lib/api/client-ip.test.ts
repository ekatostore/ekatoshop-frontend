import { describe, expect, it } from "vitest";

import { clientIpFrom, forwardedClientHeaders, normalizeIp } from "./client-ip";

const h = (init: Record<string, string>) => new Headers(init);

describe("client IP forwarding", () => {
  it("normalises ports, brackets and IPv4-mapped addresses", () => {
    expect(normalizeIp(" 41.66.200.12 ")).toBe("41.66.200.12");
    expect(normalizeIp("41.66.200.12:51234")).toBe("41.66.200.12");
    expect(normalizeIp("::ffff:127.0.0.1")).toBe("127.0.0.1");
    expect(normalizeIp("[2001:DB8::1]:443")).toBe("2001:db8::1");
    expect(normalizeIp("unknown")).toBeNull();
    expect(normalizeIp("<script>")).toBeNull();
  });

  it("takes the entry the trusted proxy added, not what the browser claimed", () => {
    // NGINX appends the real peer to whatever the browser sent.
    const spoofed = h({ "x-forwarded-for": "8.8.8.8, 41.66.200.12" });
    expect(clientIpFrom(spoofed, 1)).toBe("41.66.200.12");
    // Cloudflare -> NGINX -> Next: the client is two from the right.
    expect(clientIpFrom(h({ "x-forwarded-for": "41.66.200.12, 172.70.1.1" }), 2)).toBe("41.66.200.12");
    // Fewer entries than hops: use the leftmost rather than nothing.
    expect(clientIpFrom(h({ "x-forwarded-for": "41.66.200.12" }), 3)).toBe("41.66.200.12");
  });

  it("falls back to x-real-ip, else nothing", () => {
    expect(clientIpFrom(h({ "x-real-ip": "41.66.200.12" }))).toBe("41.66.200.12");
    expect(clientIpFrom(h({}))).toBeNull();
  });

  it("builds the upstream headers Django expects", () => {
    const ua = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Mobile/15E148 Safari/604.1";
    expect(forwardedClientHeaders(h({ "x-forwarded-for": "41.66.200.12", "user-agent": ua }))).toEqual({
      "x-forwarded-for": "41.66.200.12",
      "x-forwarded-user-agent": ua,
    });
    expect(forwardedClientHeaders(h({}))).toEqual({});
  });
});

describe("behind Cloudflare (Render fronts *.onrender.com with it)", () => {
  it("uses CF-Connecting-IP when the hop Render reports is a Cloudflare server", () => {
    const h = new Headers({ "x-forwarded-for": "104.23.170.70", "cf-connecting-ip": "41.66.200.12" });
    expect(clientIpFrom(h, 1)).toBe("41.66.200.12");
  });

  it("ignores CF-Connecting-IP when the request didn't come through Cloudflare", () => {
    const h = new Headers({ "x-forwarded-for": "41.66.200.12", "cf-connecting-ip": "1.2.3.4" });
    expect(clientIpFrom(h, 1)).toBe("41.66.200.12");
  });
});
