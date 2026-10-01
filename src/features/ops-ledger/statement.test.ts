import { describe, expect, it } from "vitest";

import { normaliseAmount, parseStatement } from "./statement";

describe("parseStatement", () => {
  it("reads a headered export in any column order, with currency and thousands", () => {
    const csv = '\uFEFFDate,Financial Transaction Id,From,Amount\n14/09,MM-8841-2Q7,024 551 7788,"GHS 8,580.00"\n14/09,MM-8822-7T1,050 118 7765,4330\n';
    expect(parseStatement(csv).lines).toEqual([
      { reference: "MM-8841-2Q7", amount: "8580.00", phone: "024 551 7788" },
      { reference: "MM-8822-7T1", amount: "4330.00", phone: "050 118 7765" },
    ]);
  });
  it("assumes reference,amount[,phone] without a header and takes magnitudes", () => {
    expect(parseStatement("A1,100\nA2,-1692.5,0271234567").lines).toEqual([
      { reference: "A1", amount: "100.00" },
      { reference: "A2", amount: "1692.50", phone: "0271234567" },
    ]);
  });
  it("reports skipped rows", () => {
    const r = parseStatement("reference,amount\nX1,\nX2,12");
    expect(r.lines).toHaveLength(1);
    expect(r.skipped).toEqual([{ row: 2, reason: "no amount" }]);
  });
  it("handles semicolons and quoted commas", () => {
    expect(parseStatement('ref;amount\n"R,1";"1,234"').lines[0]).toEqual({ reference: "R,1", amount: "1234.00" });
  });
});

describe("normaliseAmount", () => {
  it("rejects text", () => {
    expect(normaliseAmount("n/a")).toBeNull();
    expect(normaliseAmount("₵ 1,692")).toBe("1692.00");
  });
});
