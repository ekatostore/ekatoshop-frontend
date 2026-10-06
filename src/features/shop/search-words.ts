/**
 * Smarter shop search (same rules as the backend, apps/campaigns/shop.py):
 * every word must match somewhere, in any order; local words find each other
 * ("fridge" = refrigerator, "aircon" = air conditioner, "phone" = mobile...);
 * words of 3 letters or fewer match whole words only ("ac" doesn't match
 * "macbook"); and when nothing matches, likely typos are fixed against the words
 * actually on the shop ("refrigirator" -> "refrigerator").
 */
export const SYNONYMS: string[][] = [
  ["fridge", "refrigerator", "fridges", "refrigerators"],
  ["freezer", "deep freezer", "chest freezer"],
  ["aircon", "air conditioner", "air conditioning", "ac", "a/c", "split unit"],
  ["phone", "mobile", "smartphone", "cellphone", "handset", "mobile phone"],
  ["laptop", "notebook"],
  ["tv", "television", "telly", "smart tv"],
  ["washing machine", "washer"],
  ["generator", "gen", "genset"],
  ["earphones", "earbuds", "headphones", "airpods", "headset"],
  ["power bank", "powerbank"],
  ["cooker", "gas cooker", "stove"],
  ["speaker", "sound system", "bluetooth speaker"],
  ["charger", "adapter", "adaptor"],
  ["tablet", "tab", "ipad"],
  ["iron", "pressing iron"],
  ["blender", "mixer", "juicer"],
  ["solar", "solar panel", "solar system"],
  ["microwave", "microwave oven"],
];

const GROUP = new Map<string, string[]>();
for (const g of SYNONYMS) for (const w of g) GROUP.set(w, g);

export function searchWords(q: string): string[] {
  return (q.toLowerCase().match(/[\p{L}\p{N}/'-]+/gu) ?? []).filter((w) => w.length >= 2 || /^\d+$/.test(w));
}

/** The word, its singular, and everything it means. */
export function variants(word: string): Set<string> {
  const out = new Set([word]);
  if (word.length > 3 && word.endsWith("s")) out.add(word.slice(0, -1));
  for (const w of [...out]) for (const v of GROUP.get(w) ?? []) out.add(v);
  return out;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

/** Does `hay` (lower-case) contain this variant? Short ones: whole words only. */
export function contains(hay: string, v: string): boolean {
  if (v.length <= 3 && /^[a-z0-9/]+$/.test(v)) return new RegExp(`(^|[^a-z0-9])${escape(v)}([^a-z0-9]|$)`).test(hay);
  return hay.includes(v);
}

export function wordMatches(hay: string, word: string): boolean {
  for (const v of variants(word)) if (contains(hay, v)) return true;
  return false;
}

function levenshtein(a: string, b: string): number {
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0] ?? 0;
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const up = prev[j] ?? 0;
      prev[j] = Math.min(up + 1, (prev[j - 1] ?? 0) + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = up;
    }
  }
  return prev[b.length] ?? 0;
}

/** Fix likely typos against `vocab` (words on the shop + synonyms). Null if nothing changed. */
export function correctQuery(q: string, vocab: Iterable<string>): string | null {
  const words = new Set([...vocab, ...GROUP.keys()]);
  let changed = false;
  const out = searchWords(q).map((w) => {
    if (w.length < 4 || /^\d+$/.test(w) || words.has(w) || [...variants(w)].some((v) => words.has(v))) return w;
    let best: string | null = null;
    let score = 0.75;                                                // like the backend's cutoff
    for (const cand of words) {
      if (Math.abs(cand.length - w.length) > 3) continue;
      const s = 1 - levenshtein(w, cand) / Math.max(w.length, cand.length);
      if (s > score) [best, score] = [cand, s];
    }
    if (best && best !== w) changed = true;
    return best ?? w;
  });
  return changed ? out.join(" ") : null;
}

/** Words on the shop now, for correctQuery. */
export function vocabularyOf(texts: Iterable<string>): Set<string> {
  const out = new Set<string>();
  for (const t of texts) for (const w of t.toLowerCase().match(/[a-z]{3,}/g) ?? []) out.add(w);
  return out;
}
