import { describe, expect, it } from "vitest";

import { effectiveDutyClass, flattenCategories, moveAmongSiblings } from "./category-order";
import { dutyLabel, leadLabel, onTime, percentLabel, splitPlace, waLink } from "./format";
import { rowsToSpecs, specsToRows } from "./specs";
import type { Category } from "./types";

describe("catalog format", () => {
  it("formats supplier figures like the design", () => {
    expect(leadLabel({ lead_time_min: 18, lead_time_max: 24 })).toBe("18–24d");
    expect(onTime("0.94")).toEqual({ label: "94%", tone: "good" });
    expect(onTime("88").tone).toBe("warn");
    expect(onTime("0.72").tone).toBe("bad");
    expect(percentLabel("0.012")).toBe("1.2%");
    expect(splitPlace("Ningbo, CN")).toEqual({ city: "Ningbo", country: "CN" });
    expect(dutyLabel({ id: "d", name: "Appliance", duty_rate: "20.00" })).toBe("Appliance · 20%");
    expect(dutyLabel({ id: "d", name: "IT", duty_rate: "0.05" })).toBe("IT · 5%");
  });
  it("builds WhatsApp links for Ghana and China numbers", () => {
    expect(waLink("055 210 9043")).toBe("https://wa.me/233552109043");
    expect(waLink("+86 139 2288 4410")).toBe("https://wa.me/8613922884410");
    expect(waLink("")).toBeNull();
  });
});

describe("spec sheet", () => {
  it("round-trips and drops blank labels", () => {
    const rows = specsToRows({ Processor: "i5", Ports: ["USB-C"] });
    expect(rowsToSpecs([...rows, { key: 9, label: " ", value: "x" }])).toEqual({ Processor: "i5", Ports: '["USB-C"]' });
  });
});

describe("category order", () => {
  const C = [
    { id: "k", name: "Kitchen appliances", parent: null, sort_order: 20, duty_class: "a" },
    { id: "l", name: "Laptops", parent: null, sort_order: 10, duty_class: "b" },
    { id: "af", name: "Air fryers", parent: "k", sort_order: 10, duty_class: "a" },
    { id: "h", name: "Home", parent: null, sort_order: 30, duty_class: "c" },
  ] as Category[];
  it("lists parents by order with children under them", () => {
    expect(flattenCategories(C).map((r) => `${r.cat.id}:${r.depth}`)).toEqual(["l:0", "k:0", "af:1", "h:0"]);
  });
  it("moves only among siblings", () => {
    expect(moveAmongSiblings(C, "k", -1)).toEqual(["k", "l", "h"]);
    expect(moveAmongSiblings(C, "l", -1)).toBeNull();
    expect(moveAmongSiblings(C, "af", 1)).toBeNull();
  });
});

describe("effectiveDutyClass", () => {
  const C = [
    { id: "k", name: "Kitchen", parent: null, duty_class: "appliance" },
    { id: "af", name: "Air fryers", parent: "k", duty_class: null },
    { id: "bl", name: "Blenders", parent: "k", duty_class: "small" },
  ] as Category[];
  it("inherits the parent's class when a subcategory has none", () => {
    expect(effectiveDutyClass(C[1] as Category, C)).toBe("appliance");
  });
  it("uses the subcategory's own class when set", () => {
    expect(effectiveDutyClass(C[2] as Category, C)).toBe("small");
    expect(effectiveDutyClass(C[0] as Category, C)).toBe("appliance");
  });
});
