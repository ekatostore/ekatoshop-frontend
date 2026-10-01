import { describe, expect, it } from "vitest";

import { parseTracking } from "./tracking-csv";

describe("parseTracking", () => {
  it("reads codes, stage labels/aliases, dates and ETAs; reports bad rows", () => {
    const r = parseTracking("code,stage,date,eta\nBL-77213,Warehouse,2026-09-15,20–22 Sep\nAWB-4410,in transit\nX,teleport\n,customs\nBL-1,customs,15/09/2026");
    expect(r.rows).toEqual([
      { code: "BL-77213", stage: "warehouse", stage_date: "2026-09-15", new_eta: "20–22 Sep", note: undefined },
      { code: "AWB-4410", stage: "in_transit", stage_date: undefined, new_eta: undefined, note: undefined },
    ]);
    expect(r.errors).toHaveLength(3);
  });
});
