import { describe, expect, it } from "vitest";

import { analyse, buildImportCsv, guessMapping, parseCsv } from "./import-wizard";

const csv = parseCsv("item_code,title_en,fob_cny,moq_pcs,category\nHT-0301,Bath towel 70×140,38,200,Home\nht-0206,Egyptian towels,40,200,\nHT-9,,1,1,Home\n");

describe("bulk import wizard", () => {
  it("guesses the mapping from supplier column names", () => {
    expect(guessMapping(csv.headers)).toEqual(["sku", "title", "supplier_cost_cny", "ignore", "category"]);
  });

  it("classifies rows as update, uncategorised or error", () => {
    const r = analyse(csv, guessMapping(csv.headers), new Set(["HT-0206"]), [{ id: "c1", name: "Home" }], []);
    expect([r.creates, r.updates, r.errors, r.uncategorised]).toEqual([1, 1, 1, 1]);
    expect(r.rows[2]?.error).toBe("No product name");
  });

  it("builds the normalised import file, skipping rows in error", () => {
    const r = analyse(csv, guessMapping(csv.headers), new Set(["HT-0206"]), [{ id: "c1", name: "Home" }], []);
    expect(buildImportCsv(r.rows)).toBe(
      "sku_code,title,category,default_supplier,supplier_cost_cny,landed_cost_last,warranty_note\nHT-0301,Bath towel 70×140,c1,,38.00,,\nHT-0206,Egyptian towels,,,40.00,,",
    );
  });
});
