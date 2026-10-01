import { createElement, Fragment } from "react";
import { describe, expect, it } from "vitest";

import { findByText, firstEnabled, lastEnabled, optionsFromChildren, stepIndex } from "./select-core";

const opt = (props: Record<string, unknown>, text: string) => createElement("option", props, text);

describe("optionsFromChildren", () => {
  it("reads options like a native select: value falls back to the text", () => {
    const o = optionsFromChildren([opt({ key: "a", value: "a" }, "Alpha"), opt({ key: "b" }, "Greater Accra")]);
    expect(o.map((x) => [x.value, x.text])).toEqual([["a", "Alpha"], ["Greater Accra", "Greater Accra"]]);
  });

  it("flattens fragments and mapped arrays, and keeps optgroups and disabled options", () => {
    const o = optionsFromChildren(
      createElement(
        Fragment,
        null,
        opt({ key: "x", value: "", disabled: true }, "Choose…"),
        createElement("optgroup", { key: "g", label: "Ghana" }, [opt({ key: "1", value: "acc" }, "Accra"), opt({ key: "2", value: "kum" }, "Kumasi")]),
      ),
    );
    expect(o.map((x) => x.value)).toEqual(["", "acc", "kum"]);
    expect(o[0]?.disabled).toBe(true);
    expect(o[1]?.group).toBe("Ghana");
  });
});

describe("keyboard helpers", () => {
  const o = optionsFromChildren([
    opt({ key: "0", value: "0", disabled: true }, "Zero"),
    opt({ key: "1", value: "1" }, "One"),
    opt({ key: "2", value: "2", disabled: true }, "Two"),
    opt({ key: "3", value: "3" }, "Three"),
    opt({ key: "4", value: "4" }, "Thirty"),
  ]);

  it("steps over disabled options and clamps at the ends", () => {
    expect(firstEnabled(o)).toBe(1);
    expect(lastEnabled(o)).toBe(4);
    expect(stepIndex(o, 1, 1)).toBe(3);
    expect(stepIndex(o, 3, -1)).toBe(1);
    expect(stepIndex(o, 1, -1)).toBe(1);
    expect(stepIndex(o, 4, 10)).toBe(4);
  });

  it("type-to-find matches prefixes and cycles on a repeated letter", () => {
    expect(findByText(o, "thi", 0)).toBe(4);
    expect(findByText(o, "t", 1)).toBe(3);
    expect(findByText(o, "tt", 3)).toBe(4);
    expect(findByText(o, "z", 0)).toBe(-1); // Zero is disabled
  });
});
