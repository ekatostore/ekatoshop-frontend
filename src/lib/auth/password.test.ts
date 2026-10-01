import { describe, expect, it } from "vitest";

import { assessPassword, CUSTOMER_PASSWORD_POLICY, PASSWORD_RULES, rulesFor, STAFF_PASSWORD_POLICY } from "./password";

describe("customer policy (8+, number, capital - as designed)", () => {
  const P = CUSTOMER_PASSWORD_POLICY;
  it("lists exactly the designed checklist", () => {
    expect(rulesFor(P).map((r) => r.label)).toEqual(["At least 8 characters", "One number", "One capital letter"]);
  });
  it("requires all three", () => {
    expect(assessPassword("abcdefg1", P).meetsMinimum).toBe(false); // no capital
    expect(assessPassword("Abcdefgh", P).meetsMinimum).toBe(false); // no number
    expect(assessPassword("Abcdef1", P).meetsMinimum).toBe(false); // 7 chars
    expect(assessPassword("Abcdefg1", P).meetsMinimum).toBe(true);
  });
  it("reads Good at the minimum and Strong with a symbol or length", () => {
    expect(assessPassword("Abcdefg1", P).label).toBe("Good");
    expect(assessPassword("Abcdefg1!", P).label).toBe("Strong");
    expect(assessPassword("Abcdefghijk1", P).label).toBe("Strong");
    expect(assessPassword("abc", P).label).toBe("Weak");
    expect(assessPassword("", P).strength).toBe("empty");
  });
});

describe("staff policy is unchanged", () => {
  it("keeps the old rules and labels", () => {
    expect(PASSWORD_RULES.map((r) => r.label)).toEqual(["At least 10 characters", "One number", "One capital letter (recommended)", "One symbol (recommended)"]);
    expect(assessPassword("abcdefghi1").label).toBe("Fair");
    expect(assessPassword("Abcdefghi1").label).toBe("Good");
    expect(assessPassword("Abcdefghi1!").label).toBe("Strong");
    expect(assessPassword("Abcdefgh1").meetsMinimum).toBe(false); // 9 chars
    expect(assessPassword("abcdefghi1", STAFF_PASSWORD_POLICY).meetsMinimum).toBe(true);
  });
});
