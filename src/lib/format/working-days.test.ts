import { describe, expect, it } from "vitest";

import { ageInDays, policyDay, workingDaysBetween } from "./working-days";

const at = (d: string) => new Date(`${d}T10:00:00`);

describe("policyDay", () => {
  it("counts working days after close (design: closed Tue 8 Sep → day 4 on Mon 14 Sep)", () => {
    expect(policyDay(at("2026-09-08"), at("2026-09-14"))).toBe(4);
  });
  it("skips weekends", () => {
    expect(policyDay(at("2026-09-11"), at("2026-09-14"))).toBe(1);
    expect(policyDay(at("2026-09-12"), at("2026-09-14"))).toBe(1);
    expect(workingDaysBetween(at("2026-09-11"), at("2026-09-13"))).toBe(0);
  });
  it("never goes below day 1", () => {
    expect(policyDay(at("2026-09-14"), at("2026-09-14"))).toBe(1);
  });
});

describe("ageInDays", () => {
  it("counts calendar days", () => {
    expect(ageInDays(at("2026-09-10"), at("2026-09-14"))).toBe(4);
  });
});
