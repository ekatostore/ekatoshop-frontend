import { describe, expect, it } from "vitest";

import { isCloudflareIp } from "./cloudflare-ips";

describe("Cloudflare edge ranges", () => {
  it("recognises Cloudflare servers (IPv4 and IPv6)", () => {
    expect(isCloudflareIp("104.23.170.70")).toBe(true); // the "Amsterdam" sign-in
    expect(isCloudflareIp("172.70.1.1")).toBe(true);
    expect(isCloudflareIp("2606:4700:4700::1111")).toBe(true);
    expect(isCloudflareIp("2a06:98c7::1")).toBe(true);
  });

  it("doesn't match anything else", () => {
    expect(isCloudflareIp("104.28.0.1")).toBe(false); // just outside 104.24.0.0/14
    expect(isCloudflareIp("41.66.200.12")).toBe(false); // a Ghanaian address
    expect(isCloudflareIp("216.24.57.1")).toBe(false); // Render
    expect(isCloudflareIp("10.0.0.5")).toBe(false);
    expect(isCloudflareIp("2a06:98d0::1")).toBe(false);
    expect(isCloudflareIp(null)).toBe(false);
  });
});
