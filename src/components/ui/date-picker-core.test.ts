import { describe, expect, it } from "vitest";

import { addDays, addMonths, clampYmd, formatYmd, isOutOfRange, monthGrid, parseTime, parseYmd, weekday } from "./date-picker-core";

describe("date-picker core", () => {
  it("parses the native input formats and rejects impossible dates", () => {
    expect(parseYmd("2026-10-14")).toEqual({ y: 2026, m: 9, d: 14 });
    expect(parseYmd("2026-10-14T23:59")).toEqual({ y: 2026, m: 9, d: 14 });
    expect(parseYmd("2026-02-30")).toBeNull();
    expect(parseYmd("")).toBeNull();
    expect(parseTime("2026-10-14T23:59")).toEqual({ h: 23, min: 59 });
    expect(parseTime("07:05")).toEqual({ h: 7, min: 5 });
  });

  it("moves by months without overflowing short months, across years and leap years", () => {
    expect(formatYmd(addMonths({ y: 2026, m: 0, d: 31 }, 1))).toBe("2026-02-28");
    expect(formatYmd(addMonths({ y: 2028, m: 0, d: 31 }, 1))).toBe("2028-02-29");
    expect(formatYmd(addMonths({ y: 2026, m: 11, d: 15 }, 1))).toBe("2027-01-15");
    expect(formatYmd(addDays({ y: 2026, m: 11, d: 31 }, 1))).toBe("2027-01-01");
  });

  it("builds a Monday-first 6×7 month grid", () => {
    const g = monthGrid(2026, 9); // October 2026 starts on a Thursday
    expect(g).toHaveLength(6);
    expect(g.every((w) => w.length === 7)).toBe(true);
    expect(formatYmd(g[0]![0]!)).toBe("2026-09-28");
    expect(weekday(g[0]![0]!)).toBe(0);
  });

  it("respects min and max", () => {
    const min = parseYmd("2026-10-10");
    const max = parseYmd("2026-10-20");
    expect(isOutOfRange({ y: 2026, m: 9, d: 9 }, min, max)).toBe(true);
    expect(isOutOfRange({ y: 2026, m: 9, d: 15 }, min, max)).toBe(false);
    expect(formatYmd(clampYmd({ y: 2026, m: 10, d: 1 }, min, max))).toBe("2026-10-20");
  });
});
