import { afterEach, describe, expect, it, vi } from "vitest";

import { revealField, TERMS_REQUIRED } from "./form-errors";

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("sign-up form errors", () => {
  it("names all three documents", () => {
    expect(TERMS_REQUIRED).toContain("terms");
    expect(TERMS_REQUIRED).toContain("refund policy");
    expect(TERMS_REQUIRED).toContain("privacy policy");
  });

  it("waits for the error to be drawn, then centres and focuses the field", () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => frames.push(cb));
    const input = document.createElement("input");
    input.type = "checkbox";
    const scroll = vi.fn();
    input.scrollIntoView = scroll;
    document.body.append(input);

    revealField(() => input);
    expect(document.activeElement).not.toBe(input); // nothing happens until the next frame

    for (const f of frames) f(0);
    expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ block: "center" }));
    expect(document.activeElement).toBe(input);
  });

  it("does nothing when the field isn't there", () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => frames.push(cb));
    revealField(() => null);
    expect(() => frames.forEach((f) => f(0))).not.toThrow();
  });
});
