import { describe, expect, it } from "vitest";

import { normalizeApiError } from "./errors";

describe("normalizeApiError", () => {
  it("keeps a field error on a field named `code` (OTP endpoints)", () => {
    const e = normalizeApiError(400, { code: ["This field is required."] });
    expect(e.code).toBe("validation_error");
    expect(e.fieldErrors).toEqual({ code: ["This field is required."] });
    expect(e.detail).toBe("This field is required.");
  });

  it("still reads the structured shape", () => {
    const e = normalizeApiError(400, { code: "invalid_code", detail: "Wrong code.", attempts_remaining: 2 });
    expect(e.code).toBe("invalid_code");
    expect(e.detail).toBe("Wrong code.");
    expect(e.attemptsRemaining).toBe(2);
    expect(e.fieldErrors).toBeUndefined();
  });

  it("leads with the first field message instead of a generic line", () => {
    const e = normalizeApiError(400, { accepted_terms: ["You need to accept the terms and refund policy."] });
    expect(e.detail).toBe("You need to accept the terms and refund policy.");
    expect(e.fieldErrors?.accepted_terms?.[0]).toBe("You need to accept the terms and refund policy.");
  });

  it("falls back sensibly for empty bodies", () => {
    expect(normalizeApiError(429, {}).code).toBe("rate_limited");
    expect(normalizeApiError(500, "oops").detail).toBe("Something went wrong on our side. Try again shortly.");
  });
});
