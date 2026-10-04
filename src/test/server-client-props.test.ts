import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * A server component can't pass a function to a client ("use client") component:
 * the props are serialized for the browser and functions can't be. Next.js only
 * catches it at render time in production ("Functions cannot be passed directly
 * to Client Components"), which is how /orders/[id] broke. This scans the source
 * so it fails here instead.
 */
const SRC = join(process.cwd(), "src");

function walk(dir: string, ext = ".tsx"): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p, ext) : p.endsWith(ext) ? [p] : [];
  });
}

const isClient = (s: string) => /^\s*["']use client["']/.test(s);

/** Attribute text of a JSX tag starting at `i` (just after `<Name`), brace-aware. */
function tagAttrs(s: string, i: number): string {
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    const c = s[j];
    if (c === "{") depth++;
    else if (c === "}") depth--;
    else if (c === ">" && depth === 0) return s.slice(i, j);
  }
  return s.slice(i);
}

describe("server -> client component props", () => {
  it("never passes an inline function from a server component to a client component", () => {
    const files = walk(SRC);
    const clientComponents = new Set<string>();
    for (const f of files) {
      const s = readFileSync(f, "utf8");
      if (!isClient(s)) continue;
      for (const m of s.matchAll(/export (?:function|const) ([A-Z]\w*)/g)) if (m[1]) clientComponents.add(m[1]);
    }
    const problems: string[] = [];
    for (const f of files) {
      if (f.endsWith(".test.tsx")) continue;
      const s = readFileSync(f, "utf8");
      if (isClient(s)) continue;
      for (const m of s.matchAll(/<([A-Z]\w*)\b/g)) {
        const name = m[1];
        if (!name || !clientComponents.has(name) || m.index === undefined) continue;
        const attrs = tagAttrs(s, m.index + m[0].length);
        for (const a of attrs.matchAll(/\b(\w+)=\{\s*(?:async\s*)?(?:\([^()]*\)|\w+)\s*=>/g)) {
          problems.push(`${f.slice(SRC.length + 1)}:${s.slice(0, m.index).split("\n").length} <${name} ${a[1]}={() => …}>`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it("never calls a function from a client module in server code", () => {
    // e.g. /password-updated called otherDevices() from a "use client" file:
    // "Attempted to call otherDevices() from the server" in production.
    // Components (Capitalised) may be rendered; plain helpers must live in a shared module.
    const all = walk(SRC).concat(walk(SRC, ".ts")).filter((f) => !/\.test\.tsx?$/.test(f) && !f.endsWith("schema.d.ts"));
    const isClientFile = (f: string) => isClient(readFileSync(f, "utf8"));
    const resolveImport = (spec: string, from: string): string | null => {
      const base = spec.startsWith("@/") ? join(SRC, spec.slice(2)) : spec.startsWith(".") ? resolve(dirname(from), spec) : null;
      if (!base) return null;
      for (const c of [`${base}.tsx`, `${base}.ts`, join(base, "index.tsx"), join(base, "index.ts")]) if (existsSync(c)) return c;
      return null;
    };
    const problems: string[] = [];
    for (const f of all) {
      const s = readFileSync(f, "utf8");
      if (isClient(s) || /^\s*["']use server["']/.test(s)) continue;
      for (const m of s.matchAll(/import\s+\{([^}]*)\}\s+from\s+["']([^"']+)["']/g)) {
        const target = m[2] ? resolveImport(m[2], f) : null;
        if (!target || !isClientFile(target)) continue;
        for (const raw of (m[1] ?? "").split(",")) {
          const item = raw.trim();
          if (!item || item.startsWith("type ")) continue;
          const name = item.split(/\s+as\s+/).pop()?.trim() ?? "";
          if (!/^[a-z]/.test(name)) continue;
          if (new RegExp(`(?<![\\w.])${name}\\s*\\(`).test(s)) problems.push(`${f.slice(SRC.length + 1)} calls ${name}() from ${target.slice(SRC.length + 1)}`);
        }
      }
    }
    expect(problems).toEqual([]);
  });
});
