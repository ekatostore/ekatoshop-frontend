import { describe, expect, it } from "vitest";

import { closesLabel, filterRows, rowStatus, type BoardRow } from "./board";

const row = (id: string, committed: number, target: number, closesInHours: number): BoardRow => ({ id, name: id, spec: "", category: "", glyph: "laptop", shopPrice: 100, committed, target, closesInHours, tiers: [{ from: 0, price: 90 }] });
const rows = [row("a", 78, 100, 14), row("b", 112, 120, 50), row("c", 64, 60, 30), row("d", 21, 80, 140), row("e", 37, 50, 9)];

describe("hero board", () => {
  it("reads status from progress", () => {
    expect(rows.map(rowStatus)).toEqual(["filling", "near", "met", "filling", "filling"]);
  });
  it("filters by tab", () => {
    expect(filterRows(rows, "all").length).toBe(5);
    expect(filterRows(rows, "near").map((r) => r.id)).toEqual(["b"]);
    expect(filterRows(rows, "closing").map((r) => r.id)).toEqual(["e", "a"]);
  });
  it("labels closing time", () => {
    expect([9, 14, 50, 140].map(closesLabel)).toEqual(["9h", "14h", "2d", "6d"]);
  });
});
