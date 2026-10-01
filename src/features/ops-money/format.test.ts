import { describe, expect, it } from "vitest";

import { destinationLabel, providerLabel, refundAge, refundPill } from "./format";

const now = new Date("2026-09-14T10:00:00");

describe("refundPill", () => {
  it("names the failure from the code", () => {
    expect(refundPill({ status: "failed", failure_code: "wrong_number" })).toEqual({ label: "Failed · wrong number", tone: "bad" });
  });
  it("reads the provider message when there is no code", () => {
    expect(refundPill({ status: "failed", failure_reason: "Provider rejected: number not registered for MoMo" }).label).toBe(
      "Failed · wrong number",
    );
    expect(refundPill({ status: "failed", failure_reason: "timeout" }).label).toBe("Failed");
  });
  it("uses info for processing", () => {
    expect(refundPill({ status: "processing" }).tone).toBe("info");
  });
});

describe("destination", () => {
  it("shows provider and masked number", () => {
    expect(destinationLabel({ destination_provider: "mtn_momo", destination_masked: "024…7788" })).toBe("MoMo 024…7788");
    expect(destinationLabel({})).toBe("-");
    expect(providerLabel(null)).toBe("Original payment method");
    expect(providerLabel("card")).toBe("Card (original authorization)");
  });
});

describe("refundAge", () => {
  it("is urgent from day 4 of the 5-day policy", () => {
    expect(refundAge({ created_at: "2026-09-08T09:00:00", status: "queued" }, now)).toEqual({ label: "6d", urgent: true });
    expect(refundAge({ created_at: "2026-09-13T09:00:00", status: "processing" }, now).urgent).toBe(false);
  });
  it("is never urgent once completed", () => {
    expect(refundAge({ created_at: "2026-09-01T09:00:00", status: "completed" }, now).urgent).toBe(false);
  });
});
