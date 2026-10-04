/**
 * PostCSS plugin: plain-colour fallbacks for `color-mix()` (older Safari).
 *
 * Tailwind v4 writes see-through colours (`bg-on-solid/10`, `text-white/75`)
 * as `color-mix(in oklab, var(--token) 10%, transparent)`. Safari only learned
 * color-mix() in 16.2; before that Tailwind's fallback is the token at FULL
 * strength - so on older iPhones translucent tiles turned solid white and the
 * white text on them vanished (Live and Account headers, and ~90 other classes).
 *
 * Runs after Tailwind on the final CSS. It reads the theme tokens (`:root` =
 * light, `.dark` = dark), and for every `color-mix(<colour> N%, transparent)`
 * it adds, right after Tailwind's rule:
 *
 *   @supports not (color: color-mix(in lab, red, red)) {
 *     .bg-on-solid\/10 { background-color: rgb(255 255 255 / 0.1) }
 *     :where(.dark) .bg-on-solid\/10 { background-color: … }   (if dark differs)
 *   }
 *
 * Browsers that support color-mix() never read these. `:where(.dark)` adds no
 * specificity, so hover/focus utilities still win exactly as before.
 */
"use strict";

const SUPPORTS_NOT = "not (color: color-mix(in lab, red, red))";
const NAMED = { white: [255, 255, 255, 1], black: [0, 0, 0, 1], transparent: [0, 0, 0, 0] };

/** Split on top-level commas (ignoring commas inside parentheses). */
function splitTop(text) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === "(") depth += 1;
    else if (ch === ")") depth -= 1;
    else if (ch === "," && depth === 0) {
      parts.push(text.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(text.slice(start).trim());
  return parts;
}

/** Follow var(--x[, fallback]) through the token map (depth-limited). */
function resolveVars(value, vars, depth = 0) {
  if (depth > 10) return null;
  const v = value.trim();
  const m = /^var\(\s*(--[\w-]+)\s*(?:,\s*([\s\S]+))?\)$/.exec(v);
  if (!m) return v;
  const next = vars[m[1]] ?? m[2];
  return next == null ? null : resolveVars(next, vars, depth + 1);
}

/** A literal colour -> [r, g, b, a] (hex, rgb()/rgba() in either syntax, a few names); null if unsupported. */
function parseColor(text) {
  const v = text.trim().toLowerCase();
  if (NAMED[v]) return NAMED[v].slice();
  let m = /^#([0-9a-f]{3,8})$/.exec(v);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = h.split("").map((c) => c + c).join("");
    if (h.length !== 6 && h.length !== 8) return null;
    const n = (i) => parseInt(h.slice(i, i + 2), 16);
    return [n(0), n(2), n(4), h.length === 8 ? n(6) / 255 : 1];
  }
  m = /^rgba?\(([^)]*)\)$/.exec(v);
  if (m) {
    const nums = m[1].replace(/\//g, " ").split(/[\s,]+/).filter(Boolean);
    if (nums.length < 3) return null;
    const ch = (s) => (s.endsWith("%") ? (parseFloat(s) / 100) * 255 : parseFloat(s));
    const a = nums[3] == null ? 1 : nums[3].endsWith("%") ? parseFloat(nums[3]) / 100 : parseFloat(nums[3]);
    const out = [ch(nums[0]), ch(nums[1]), ch(nums[2]), a];
    return out.every((x) => Number.isFinite(x)) ? out : null;
  }
  return null;
}

/** Colours old Safari understands natively, given an extra opacity factor. */
function colourWithAlpha(resolved, factor) {
  const rgb = parseColor(resolved);
  if (rgb) {
    const a = Math.round(rgb[3] * factor * 1000) / 1000;
    return `rgb(${rgb.slice(0, 3).map((x) => Math.round(x)).join(" ")} / ${a})`;
  }
  // oklch()/oklab()/hsl() without alpha (Tailwind's palette): Safari 15.4+ reads these directly.
  const m = /^(oklch|oklab|hsl|lab|lch)\(([^/)]*)\)$/i.exec(resolved.trim());
  if (m) return `${m[1]}(${m[2].trim()} / ${Math.round(factor * 1000) / 1000})`;
  return null;
}

/** Replace every `color-mix(in <space>, <colour> N%, transparent)` in a value; null if any can't be resolved. */
function replaceColorMix(value, vars) {
  let out = "";
  let i = 0;
  let found = false;
  while (i < value.length) {
    const at = value.indexOf("color-mix(", i);
    if (at === -1) {
      out += value.slice(i);
      break;
    }
    out += value.slice(i, at);
    let depth = 0;
    let end = at;
    for (let j = at; j < value.length; j += 1) {
      if (value[j] === "(") depth += 1;
      else if (value[j] === ")") {
        depth -= 1;
        if (depth === 0) {
          end = j;
          break;
        }
      }
    }
    const args = splitTop(value.slice(at + "color-mix(".length, end));
    if (args.length !== 3 || !/^in\s/i.test(args[0])) return null;
    const [, a, b] = args;
    const isTransparent = (s) => s.trim().toLowerCase() === "transparent";
    const coloured = isTransparent(b) ? a : isTransparent(a) ? b : null;
    if (!coloured) return null;
    const pm = /^([\s\S]+?)\s+([\d.]+)%$/.exec(coloured.trim());
    const colourExpr = pm ? pm[1] : coloured.trim();
    const pct = pm ? parseFloat(pm[2]) / 100 : 0.5;
    const resolved = resolveVars(colourExpr, vars);
    if (resolved == null || /currentcolor/i.test(resolved)) return null;
    const plain = colourWithAlpha(resolved, pct);
    if (!plain) return null;
    out += plain;
    found = true;
    i = end + 1;
  }
  return found ? out : null;
}

/** Prefix a selector list so it only applies under `.dark` (no added specificity). */
function darkSelector(selector) {
  return splitTop(selector)
    .map((part) => {
      const p = part.trim();
      if (p.startsWith(":root") || p.startsWith("html")) return p.replace(/^(:root|html)/, "$1.dark");
      return `:where(.dark) ${p}`;
    })
    .join(", ");
}

/** Theme tokens: light = custom properties on :root/:host/html; dark = light + those on .dark. */
function collectTokens(root) {
  const light = {};
  const dark = {};
  root.walkDecls(/^--/, (decl) => {
    const rule = decl.parent;
    if (!rule || rule.type !== "rule") return;
    const sels = splitTop(rule.selector).map((s) => s.trim());
    const inMedia = (() => {
      for (let p = rule.parent; p; p = p.parent) if (p.type === "atrule" && /^(media|supports)$/i.test(p.name)) return true;
      return false;
    })();
    if (inMedia) return;
    if (sels.some((s) => s === ".dark" || s === ":root.dark" || s === "html.dark")) dark[decl.prop] = decl.value;
    else if (sels.some((s) => s === ":root" || s === ":host" || s === "html")) light[decl.prop] = decl.value;
  });
  return { light, dark: { ...light, ...dark } };
}

function plugin() {
  return {
    postcssPlugin: "ekatostore-color-mix-fallback",
    OnceExit(root, { AtRule, Rule, Declaration }) {
      const { light, dark } = collectTokens(root);
      const groups = new Map(); // anchor node -> fallback rules to insert after it

      // Fallbacks already present (the CSS was processed before): don't add them twice.
      const done = new Set();
      root.walkAtRules("supports", (at) => {
        if (!/not\s*\(color:\s*color-mix/.test(at.params)) return;
        at.walkDecls((d) => done.add(`${d.parent.selector}|${d.prop}`));
      });

      root.walkDecls((decl) => {
        if (!decl.value.includes("color-mix(") || !decl.value.includes("transparent")) return;
        const rule = decl.parent && decl.parent.type === "rule" ? decl.parent : null;
        let owner = decl.parent;
        while (owner && owner.type !== "rule") owner = owner.parent;
        if (!owner) return;
        // Skip our own output and anything already in a "not color-mix" branch.
        for (let p = decl.parent; p; p = p.parent) if (p.type === "atrule" && /not\s*\(color:\s*color-mix/.test(p.params)) return;

        if (done.has(`${owner.selector}|${decl.prop}`)) return;
        done.add(`${owner.selector}|${decl.prop}`);

        const lightValue = replaceColorMix(decl.value, light);
        if (!lightValue) return;
        const darkValue = replaceColorMix(decl.value, dark) ?? lightValue;

        // Insert after the outermost "@supports (color-mix)" wrapper of this declaration, else after its rule.
        let anchor = owner;
        for (let p = decl.parent; p && p !== root; p = p.parent) {
          if (p.type === "atrule" && p.name === "supports" && /color-mix/.test(p.params)) anchor = p.parent && p.parent.type === "rule" ? p.parent : p;
        }
        if (rule === null && decl.parent.type === "atrule") anchor = owner; // nested: @supports inside the rule

        const out = groups.get(anchor) || [];
        out.push(new Rule({ selector: owner.selector, nodes: [new Declaration({ prop: decl.prop, value: lightValue, important: decl.important })] }));
        if (darkValue !== lightValue) {
          out.push(new Rule({ selector: darkSelector(owner.selector), nodes: [new Declaration({ prop: decl.prop, value: darkValue, important: decl.important })] }));
        }
        groups.set(anchor, out);
      });

      for (const [anchor, rules] of groups) {
        const block = new AtRule({ name: "supports", params: SUPPORTS_NOT });
        for (const r of rules) block.append(r);
        anchor.after(block);
      }
    },
  };
}
plugin.postcss = true;

module.exports = plugin;
module.exports.default = plugin;
// Exposed for tests.
module.exports.__test = { splitTop, resolveVars, parseColor, colourWithAlpha, replaceColorMix, darkSelector };
