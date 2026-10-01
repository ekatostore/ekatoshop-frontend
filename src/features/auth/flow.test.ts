import { describe, expect, it } from "vitest";

import {
  attemptsSentence,
  codePhaseFor,
  compactCedis,
  emailLinkOutcome,
  formatPhoneIntl,
  heroCopy,
  isEmail,
  lockDeadline,
  readGoogleTicket,
  resolveResetStep,
  supportHref,
  toPasswordPolicy,
} from "./flow";

const err = (code: string, extra: Record<string, unknown> = {}) => ({ code, detail: "x", ...extra });

describe("codePhaseFor", () => {
  it("maps backend codes to the designed screen states", () => {
    expect(codePhaseFor(null)).toBe("entry");
    expect(codePhaseFor(err("invalid_code"))).toBe("wrong");
    expect(codePhaseFor(err("code_expired"))).toBe("expired");
    expect(codePhaseFor(err("no_challenge"))).toBe("expired");
    expect(codePhaseFor(err("code_locked"))).toBe("locked");
    expect(codePhaseFor(err("rate_limited"))).toBe("error");
    expect(codePhaseFor(err("network_error"))).toBe("error");
  });
});

describe("lockDeadline", () => {
  const now = new Date("2026-09-27T09:58:00Z");
  it("prefers locked_until, else now + retry_after", () => {
    expect(lockDeadline({ lockedUntil: "2026-09-27T10:13:00Z" }, now)?.toISOString()).toBe("2026-09-27T10:13:00.000Z");
    expect(lockDeadline({ retryAfter: 900 }, now)?.toISOString()).toBe("2026-09-27T10:13:00.000Z");
  });
  it("is null when the backend gives no timing", () => {
    expect(lockDeadline({}, now)).toBeNull();
    expect(lockDeadline({ lockedUntil: "garbage", retryAfter: 0 }, now)).toBeNull();
  });
});

describe("attemptsSentence", () => {
  it("matches the design's wording and handles the edges", () => {
    expect(attemptsSentence(2)).toBe("You have 2 attempts left before we pause verification for 15 minutes.");
    expect(attemptsSentence(1, "sign-in")).toBe("You have 1 attempt left before we pause sign-in for 15 minutes.");
    expect(attemptsSentence(0)).toBe("That was the last try before we pause verification for 15 minutes.");
    expect(attemptsSentence(undefined)).toBe("Check the code and try again.");
  });
});

describe("formatPhoneIntl", () => {
  it("spaces a Ghana number like the designs", () => {
    expect(formatPhoneIntl("+233245517788")).toBe("+233 24 551 7788");
    expect(formatPhoneIntl("+447700900123")).toBe("+447700900123");
  });
});

describe("supportHref", () => {
  it("prefers WhatsApp, falls back to email, else nothing", () => {
    expect(supportHref({ whatsapp: "+233 24 551 7788", email: "a@b.co" }, "Hi")).toBe("https://wa.me/233245517788?text=Hi");
    expect(supportHref({ whatsapp: null, email: "help@ekatostore.co" })).toBe("mailto:help@ekatostore.co?subject=Help%20signing%20in");
    expect(supportHref({ whatsapp: "", email: null })).toBeNull();
  });
});

describe("resolveResetStep", () => {
  it("only shows a step when its data is in memory", () => {
    expect(resolveResetStep(null, { phone: false, code: false })).toBe("identify");
    expect(resolveResetStep("code", { phone: true, code: false })).toBe("code");
    expect(resolveResetStep("password", { phone: true, code: true })).toBe("password");
  });
  it("falls back safely after a refresh", () => {
    expect(resolveResetStep("code", { phone: false, code: false })).toBe("identify");
    expect(resolveResetStep("password", { phone: true, code: false })).toBe("code");
    expect(resolveResetStep("password", { phone: false, code: false })).toBe("identify");
    expect(resolveResetStep("bogus", { phone: true, code: true })).toBe("identify");
  });
});

describe("hero and formatting", () => {
  it("puts the refund SLA from settings into the hero", () => {
    expect(heroCopy("start", 5).body).toContain("within 5 working days");
    expect(heroCopy("start", 7).body).toContain("within 7 working days");
  });
  it("compacts cedi totals", () => {
    expect(compactCedis(1_300_000)).toBe("₵1.3m");
    expect(compactCedis(84_500)).toBe("₵84.5k");
    expect(compactCedis(950)).toBe("₵950");
  });
  it("accepts plausible emails only", () => {
    expect(isEmail("ama.kyei@gmail.com")).toBe(true);
    expect(isEmail(" ama@x.co ")).toBe(true);
    expect(isEmail("ama@gmail")).toBe(false);
    expect(isEmail("ama kyei@gmail.com")).toBe(false);
  });
});

describe("readGoogleTicket", () => {
  const now = 1_000_000_000;
  const raw = (o: object) => JSON.stringify(o);
  it("accepts a fresh ticket", () => {
    expect(readGoogleTicket(raw({ ticket: "t1", fullName: "Ama Kyei", email: "a@b.co", at: now - 60_000 }), now)).toEqual({ ticket: "t1", fullName: "Ama Kyei", email: "a@b.co", at: now - 60_000 });
  });
  it("rejects missing, malformed, expired or future tickets", () => {
    expect(readGoogleTicket(null, now)).toBeNull();
    expect(readGoogleTicket("{nope", now)).toBeNull();
    expect(readGoogleTicket(raw({ ticket: "", at: now }), now)).toBeNull();
    expect(readGoogleTicket(raw({ ticket: "t1", at: now - 14 * 60_000 }), now)?.ticket).toBe("t1");
    expect(readGoogleTicket(raw({ ticket: "t1", at: now - 16 * 60_000 }), now)).toBeNull();
    expect(readGoogleTicket(raw({ ticket: "t1", at: now + 5 * 60_000 }), now)).toBeNull();
  });
});

describe("toPasswordPolicy", () => {
  it("uses the backend's rules", () => {
    expect(toPasswordPolicy({ min_length: 12, require_number: true, require_capital: false })).toEqual({ minLength: 12, requireNumber: true, requireCapital: false, suggestSymbol: false });
  });
  it("falls back to the designed rules, and ignores nonsense", () => {
    expect(toPasswordPolicy(null)).toEqual({ minLength: 8, requireNumber: true, requireCapital: true, suggestSymbol: false });
    expect(toPasswordPolicy({ min_length: 2 }).minLength).toBe(8);
  });
});

describe("emailLinkOutcome", () => {
  it("separates a bad link from a failed check", () => {
    expect(emailLinkOutcome({ ok: true })).toBe("confirmed");
    expect(emailLinkOutcome({ ok: false, error: { code: "token_invalid" } })).toBe("invalid");
    expect(emailLinkOutcome({ ok: false, error: { code: "network_error" } })).toBe("retry");
    expect(emailLinkOutcome({ ok: false, error: { code: "rate_limited" } })).toBe("retry");
  });
});
