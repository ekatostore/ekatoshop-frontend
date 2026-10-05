import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * OpsPageBar portals its actions into the top bar - outside any <form>. A
 * type="submit" button there does nothing unless it names its form with
 * form={id} (desktop "Save changes" on the campaign edit page did nothing,
 * while the phone button inside the form worked).
 */
const SRC = join(process.cwd(), "src");
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith(".tsx") && !p.endsWith(".test.tsx") ? [p] : [];
  });

describe("page-bar submit buttons", () => {
  it("name their form, since the page bar sits outside it", () => {
    const problems = walk(SRC).filter((f) => {
      const s = readFileSync(f, "utf8");
      if (!s.includes("<OpsPageBar") || !s.includes('type="submit"')) return false;
      const submits = s.match(/<Button\b[^>]*type="submit"[^>]*>/g) ?? [];
      return submits.some((tag) => !/\bform=\{/.test(tag));
    });
    expect(problems.map((f) => f.slice(SRC.length + 1))).toEqual([]);
  });
});
