import { beforeEach, describe, expect, it, vi } from "vitest";

const GET = vi.fn();
vi.mock("@/lib/api/client", () => ({
  api: { GET: (...args: unknown[]) => GET(...args) },
  unwrap: async (call: Promise<{ data?: unknown; error?: unknown; response: { ok: boolean; status: number } }>) => {
    const r = await call;
    if (!r.response.ok) throw Object.assign(new Error("api"), { status: r.response.status });
    return r.data;
  },
}));

const ok = (data: unknown) => Promise.resolve({ data, response: { ok: true, status: 200 } });
const fail = (status: number) => Promise.resolve({ error: {}, response: { ok: false, status } });

describe("saved store: loading the saved list for list cards", () => {
  beforeEach(() => {
    vi.resetModules();
    GET.mockReset();
  });

  it("follows every page and knows the buyer is signed in", async () => {
    GET.mockImplementationOnce(() => ok({ results: [{ id: "s1", campaign: "c1" }], next: "page2" }))
      .mockImplementationOnce(() => ok({ results: [{ id: "s2", campaign: "c2" }], next: null }));
    const { useSavedStore } = await import("./saved-store");
    await useSavedStore.getState().ensureLoaded();
    expect(useSavedStore.getState().ids).toEqual({ c1: "s1", c2: "s2" });
    expect(useSavedStore.getState().authed).toBe(true);
  });

  it("treats a 401 as signed out, and loads only once however many buttons ask", async () => {
    GET.mockImplementation(() => fail(401));
    const { useSavedStore } = await import("./saved-store");
    await Promise.all([useSavedStore.getState().ensureLoaded(), useSavedStore.getState().ensureLoaded()]);
    expect(useSavedStore.getState().authed).toBe(false);
    expect(GET).toHaveBeenCalledTimes(1);
  });
});
