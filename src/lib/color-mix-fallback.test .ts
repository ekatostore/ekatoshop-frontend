import postcss from "postcss";
import { describe, expect, it } from "vitest";

import colorMixFallback from "../../postcss-color-mix-fallback.cjs";

/**
 * Older Safari (< 16.2, older iPhones) has no color-mix(): Tailwind's fallback
 * there is the token at full strength, so translucent tiles went solid white.
 * The plugin adds plain-colour fallbacks only those browsers read.
 */
// Called -> a plain plugin object (matches PostCSS's types; same behaviour as passing the creator).
const run = async (css: string) => (await postcss([colorMixFallback()]).process(css, { from: undefined })).css;

const THEME = ":root { --c-on-solid: #ffffff; --c-accent: #1d4ed8; } .dark { --c-accent: #6ea0ff; }";
const utility = (cls: string, prop: string, token: string, pct: number) => `
@layer utilities {
  ${cls} { ${prop}: var(${token}); }
  @supports (color: color-mix(in lab, red, red)) {
    ${cls} { ${prop}: color-mix(in oklab, var(${token}) ${pct}%, transparent); }
  }
}`;

describe("color-mix fallbacks for older Safari", () => {
  it("gives the Live/Account header tiles their see-through white back", async () => {
    const out = await run(THEME + utility(".bg-on-solid\\/\\[0\\.08\\]", "background-color", "--c-on-solid", 8));
    expect(out).toContain("@supports not (color: color-mix(in lab, red, red))");
    expect(out).toContain("background-color: rgb(255 255 255 / 0.08)");
  });

  it("uses the dark theme's colour under .dark when it differs", async () => {
    const out = await run(THEME + utility(".bg-accent\\/10", "background-color", "--c-accent", 10));
    expect(out).toContain(".bg-accent\\/10 { background-color: rgb(29 78 216 / 0.1)");
    expect(out).toContain(":where(.dark) .bg-accent\\/10 { background-color: rgb(110 160 255 / 0.1)");
  });

  it("leaves modern browsers' rules and uncomputable colours alone", async () => {
    const css = THEME + utility(".text-on-solid\\/75", "color", "--c-on-solid", 75) + "\n::placeholder { color: color-mix(in oklab, currentcolor 50%, transparent); }";
    const out = await run(css);
    expect(out).toContain("color: color-mix(in oklab, var(--c-on-solid) 75%, transparent)"); // still there for new browsers
    expect(out.match(/@supports not/g)).toHaveLength(1);                                     // nothing for currentcolor
  });

  it("doesn't add fallbacks twice if the CSS is processed again", async () => {
    const once = await run(THEME + utility(".bg-accent\\/10", "background-color", "--c-accent", 10));
    expect((await run(once)).match(/@supports not/g)).toHaveLength(1);
  });
});
