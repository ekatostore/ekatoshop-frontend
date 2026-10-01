import { describe, expect, it, vi } from "vitest";

import type { ActionResult } from "../types";
import { runWithChallenge } from "./core";

const required = (siteKey = "site-1"): ActionResult<string> => ({
  ok: false,
  error: { code: "challenge_required", detail: "Please confirm you're not a robot.", body: { site_key: siteKey, reason: "number" } },
});
const failed: ActionResult<string> = {
  ok: false,
  error: { code: "challenge_failed", detail: "That check didn't work.", body: { site_key: "site-1" } },
};

describe("runWithChallenge", () => {
  it("passes straight through when no check is asked for", async () => {
    const run = vi.fn(async () => ({ ok: true, data: "sent" }) as ActionResult<string>);
    const obtain = vi.fn();
    expect(await runWithChallenge(run, obtain)).toEqual({ ok: true, data: "sent" });
    expect(obtain).not.toHaveBeenCalled();
  });

  it("gets a token and repeats the request with it", async () => {
    const run = vi.fn(async (token?: string) => (token ? { ok: true, data: token } : required()) as ActionResult<string>);
    const obtain = vi.fn(async () => "tok-1");
    expect(await runWithChallenge(run, obtain)).toEqual({ ok: true, data: "tok-1" });
    expect(obtain).toHaveBeenCalledWith({ siteKey: "site-1", failed: false });
    expect(run).toHaveBeenLastCalledWith("tok-1");
  });

  it("asks again with a fresh token after a rejected one", async () => {
    const run = vi
      .fn<(token?: string) => Promise<ActionResult<string>>>()
      .mockResolvedValueOnce(required())
      .mockResolvedValueOnce(failed)
      .mockResolvedValueOnce({ ok: true, data: "sent" });
    const obtain = vi.fn().mockResolvedValueOnce("tok-1").mockResolvedValueOnce("tok-2");
    expect(await runWithChallenge(run, obtain)).toEqual({ ok: true, data: "sent" });
    expect(obtain).toHaveBeenLastCalledWith({ siteKey: "site-1", failed: true });
    expect(run).toHaveBeenLastCalledWith("tok-2");
  });

  it("stops when the person closes the check", async () => {
    const res = await runWithChallenge(async () => required(), async () => null);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("challenge_cancelled");
  });

  it("uses the fallback site key, and reports when there is none", async () => {
    const noKey: ActionResult<string> = { ok: false, error: { code: "challenge_required", detail: "x" } };
    const obtain = vi.fn(async () => "tok");
    await runWithChallenge(async (t) => (t ? { ok: true, data: "ok" } : noKey), obtain, { fallbackSiteKey: "env-key" });
    expect(obtain).toHaveBeenCalledWith({ siteKey: "env-key", failed: false });
    const res = await runWithChallenge(async () => noKey, obtain);
    if (!res.ok) expect(res.error.code).toBe("challenge_unavailable");
  });

  it("gives up after maxAttempts and returns the backend's last error", async () => {
    const res = await runWithChallenge(async () => failed, async () => "tok", { maxAttempts: 2 });
    expect(res).toEqual(failed);
  });

  it("leaves other errors alone (e.g. 429 otp_limit)", async () => {
    const limit: ActionResult<string> = { ok: false, error: { code: "otp_limit", detail: "Too many", retryAfter: 3600 } };
    const obtain = vi.fn();
    expect(await runWithChallenge(async () => limit, obtain)).toEqual(limit);
    expect(obtain).not.toHaveBeenCalled();
  });
});
