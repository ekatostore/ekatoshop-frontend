import { describe, expect, it } from "vitest";

import { channelsOf, renderSample, smsCount, templateVariables, tokenize } from "./sms";

describe("templates", () => {
  it("finds variables and renders sample data", () => {
    const body = "Good news {{ first_name }} - {{ product }} reached its group target. Track: {{link}}";
    expect(templateVariables(body)).toEqual(["first_name", "product", "link"]);
    expect(renderSample(body).startsWith("Good news Ama - Silver Crest 5.5L Air Fryer")).toBe(true);
    expect(renderSample("Hi {{ nope }}")).toBe("Hi [nope]");
    expect(tokenize("a {{ x }} b").map((p) => p.variable)).toEqual([false, true, false]);
  });
  it("normalises channels", () => {
    expect(channelsOf(["SMS", "push"])).toEqual(["sms", "push"]);
    expect(channelsOf("sms, whatsapp")).toEqual(["sms", "whatsapp"]);
    expect(channelsOf(null)).toEqual([]);
  });
});

describe("smsCount", () => {
  it("bills GSM-7 at 160 / 153 and extension characters as 2", () => {
    expect(smsCount("a".repeat(160)).segments).toBe(1);
    expect(smsCount("a".repeat(161)).segments).toBe(2);
    expect(smsCount("€".repeat(80)).segments).toBe(1);
    expect(smsCount("€".repeat(81)).segments).toBe(2);
  });
  // The em dash is deliberate here (written as \u2014 so the dash clean-up script
  // never changes it): it's the classic character that forces costlier Unicode SMS.
  it("switches to Unicode for an em dash and ₵ (70 / 67)", () => {
    const u = smsCount(`Good news \u2014 ${"a".repeat(60)}`);
    expect(u).toMatchObject({ encoding: "Unicode", unicodeChars: ["\u2014"], segments: 2 });
    expect(smsCount("₵").encoding).toBe("Unicode");
  });

  it("keeps a plain hyphen in the cheaper GSM-7 encoding", () => {
    expect(smsCount(`Good news - ${"a".repeat(60)}`)).toMatchObject({ encoding: "GSM-7", unicodeChars: [], segments: 1 });
  });
});
