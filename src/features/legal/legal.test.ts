import { describe, expect, it } from "vitest";

import { legalFacts } from "./facts";
import { privacyDoc } from "./privacy";
import { termsDoc } from "./terms";

const text = (doc: ReturnType<typeof termsDoc>) =>
  [doc.intro, ...doc.summary, ...doc.sections.flatMap((s) => s.blocks.flatMap((b) => (typeof b === "string" ? [b] : b.list)))].join("\n");

describe("legal documents", () => {
  it("quote the live settings, so the text matches the app", () => {
    const facts = legalFacts({
      support: { whatsapp: "233241234567", email: "help@ekatostore.co", phone: null, hours: null, replyWithinMinutes: 30 },
      damageReportHours: 72,
      refundSlaDays: 7,
      cancelRefundDays: { min: 2, max: 4 },
    } as never);
    const terms = text(termsDoc(facts));
    expect(terms).toContain("within 72 hours of delivery");
    expect(terms).toContain("within 2 to 4 working days");
    expect(terms).toContain("within 7 working days");
    expect(terms).toContain("WhatsApp 024 123 4567 or email help@ekatostore.co");
  });

  it("fall back to sensible defaults without settings", () => {
    const f = legalFacts(null);
    expect(f.damageReportHours).toBe(48);
    expect(f.contact).toBe("Help and support in your account");
    expect(text(privacyDoc(f))).toContain("Data Protection Act, 2012 (Act 843)");
  });

  it("give every section a unique id for the contents links", () => {
    for (const doc of [termsDoc(legalFacts(null)), privacyDoc(legalFacts(null))]) {
      const ids = doc.sections.map((s) => s.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});
