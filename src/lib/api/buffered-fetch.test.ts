import { afterEach, describe, expect, it, vi } from "vitest";

import { bufferedFetch } from "./buffered-fetch";

describe("bufferedFetch", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sends a POST body as a fixed-length buffer with the same method and headers", async () => {
    const seen: { url?: string; init?: RequestInit } = {};
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
      seen.url = url;
      seen.init = init;
      return new Response("{}", { status: 200 });
    }));
    const req = new Request("http://api.test/api/v1/auth/staff/login/", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer t" },
      body: JSON.stringify({ email: "ops@e.test", password: "secret" }),
    });
    await bufferedFetch(req);
    expect(seen.url).toBe("http://api.test/api/v1/auth/staff/login/");
    expect(seen.init?.method).toBe("POST");
    expect(seen.init?.body).toBeInstanceOf(ArrayBuffer);
    expect(new TextDecoder().decode(seen.init?.body as ArrayBuffer)).toBe('{"email":"ops@e.test","password":"secret"}');
    expect(new Headers(seen.init?.headers).get("authorization")).toBe("Bearer t");
  });

  it("sends no body for GET", async () => {
    const fetchMock = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);
    await bufferedFetch(new Request("http://api.test/x/"));
    const init = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect(init.method).toBe("GET");
    expect(init.body).toBeUndefined();
  });
});
