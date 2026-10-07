import { describe, expect, it } from "vitest";

import { refundPolicyDoc } from "./refund";

const TEXT = `Ekatostore Refund Policy

Your money is held safely, not spent, until your group buy reaches its target.

1. Cancelling
You can cancel free of charge until the group reaches its target.

3. Where your refund goes
Refunds always go back to where the money came from:
- Mobile Money: the same number that paid
- Card: the same card
If it can't go back, we'll contact you.

Questions? Message us through Help in the app.`;

describe("refund policy as a legal document", () => {
  const doc = refundPolicyDoc(TEXT, "2026-10-07");

  it("uses the intro and numbered headings (without their numbers)", () => {
    expect(doc.intro).toBe("Your money is held safely, not spent, until your group buy reaches its target.");
    expect(doc.sections.map((s) => s.title)).toEqual(["Cancelling", "Where your refund goes"]);
    expect(doc.sections[0]?.id).toBe("cancelling");
  });

  it("turns dash lines into a list and keeps paragraphs around it", () => {
    expect(doc.sections[1]?.blocks).toEqual([
      "Refunds always go back to where the money came from:",
      { list: ["Mobile Money: the same number that paid", "Card: the same card"] },
      "If it can't go back, we'll contact you.",
      "Questions? Message us through Help in the app.",
    ]);
  });

  it("still renders text without numbered headings", () => {
    const plain = refundPolicyDoc("Refunds go back to where you paid from.", "2026-10-07");
    expect(plain.sections).toEqual([{ id: "policy", title: "Policy", blocks: ["Refunds go back to where you paid from."] }]);
  });
});
