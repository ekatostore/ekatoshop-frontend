import { currentBand, DAY_MS, isOpen, moqReached, percent, unitsLeft } from "./campaign-math";
import type { ShopCampaign, ShopCategory } from "./types";
import { correctQuery, searchWords, vocabularyOf, wordMatches } from "./search-words";

/**
 * Browse, search and feed queries over the visible catalogue. Live campaigns
 * number in the dozens, so the server fetches them all (cached) and this
 * does search, filters, sort and facet counts - until the backend serves
 * them (API gap S8), at which point only the fetch changes.
 *
 * Facet rule: each count applies every *other* active filter but not its
 * own, so "Near MOQ (7)" and "Clear 'Under ₵4,000' to see 3 more" stay true
 * while several filters are on.
 */

export type StatusGroup = "near_moq" | "closing_24h" | "target_met" | "just_launched";
export type SortKey = "closest" | "closing" | "new" | "price_low" | "price_high" | "relevance";

export const STATUS_LABEL: Record<StatusGroup, string> = {
  near_moq: "Near MOQ",
  closing_24h: "Closing under 24h",
  target_met: "MOQ reached",
  just_launched: "Just launched",
};

export const SORT_LABEL: Record<SortKey, string> = {
  closest: "Closest to MOQ",
  closing: "Closing soonest",
  new: "Newest",
  price_low: "Price: low to high",
  price_high: "Price: high to low",
  relevance: "Relevance",
};

export interface CatalogQuery {
  q: string;
  status: StatusGroup[];
  category: string | null;
  priceMin: number | null;
  priceMax: number | null;
  /** Estimated delivery within N days (S7 estimated_delivery). */
  deliveryDays: number | null;
  sort: SortKey;
}

export const DELIVERY_OPTIONS = [30, 45, 60] as const;

export type CatalogCampaign = ShopCampaign & { published_at?: string | null };

const STATUSES = Object.keys(STATUS_LABEL) as StatusGroup[];
const SORTS = Object.keys(SORT_LABEL) as SortKey[];

type Params = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const num = (v: string | undefined) => {
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

export function parseCatalogQuery(sp: Params, defaults: Partial<CatalogQuery> = {}): CatalogQuery {
  const statusRaw = first(sp.status);
  const status = statusRaw ? (statusRaw.split(",").filter((s) => (STATUSES as string[]).includes(s)) as StatusGroup[]) : (defaults.status ?? []);
  const q = (first(sp.q) ?? defaults.q ?? "").trim().slice(0, 80);
  const sortRaw = first(sp.sort);
  const sort = (sortRaw && (SORTS as string[]).includes(sortRaw) ? sortRaw : defaults.sort ?? (q ? "relevance" : "closest")) as SortKey;
  return {
    q,
    status,
    category: first(sp.category) || defaults.category || null,
    priceMin: num(first(sp.min)),
    priceMax: num(first(sp.max)),
    deliveryDays: num(first(sp.delivery)),
    sort,
  };
}

/** URL for a query with some fields changed; drops defaults to keep links short. */
export function catalogHref(base: string, query: CatalogQuery, patch: Partial<CatalogQuery> = {}): string {
  const q = { ...query, ...patch };
  const sp = new URLSearchParams();
  if (q.q) sp.set("q", q.q);
  if (q.status.length) sp.set("status", q.status.join(","));
  if (q.category) sp.set("category", q.category);
  if (q.priceMin !== null) sp.set("min", String(q.priceMin));
  if (q.priceMax !== null) sp.set("max", String(q.priceMax));
  if (q.deliveryDays !== null) sp.set("delivery", String(q.deliveryDays));
  if (q.sort !== (q.q ? "relevance" : "closest")) sp.set("sort", q.sort);
  const s = sp.toString();
  return s ? `${base}?${s}` : base;
}

export function toggleStatus(query: CatalogQuery, group: StatusGroup): StatusGroup[] {
  return query.status.includes(group) ? query.status.filter((s) => s !== group) : [...query.status, group];
}

/* ───────── Matching ───────── */

export function priceOf(c: CatalogCampaign): number {
  return currentBand(c)?.price ?? Number.POSITIVE_INFINITY;
}

export function inStatus(c: CatalogCampaign, group: StatusGroup, now: Date): boolean {
  const open = isOpen(c, now);
  switch (group) {
    case "near_moq":
      return open && !moqReached(c) && percent(c) >= 80;
    case "closing_24h": {
      const ms = Date.parse(c.deadline) - now.getTime();
      return open && ms > 0 && ms < DAY_MS;
    }
    case "target_met":
      return moqReached(c);
    case "just_launched":
      return Boolean(c.published_at) && now.getTime() - Date.parse(c.published_at as string) < 3 * DAY_MS;
  }
}

function haystack(c: CatalogCampaign): string {
  const specs = c.product_specs ? Object.values(c.product_specs).filter((v) => typeof v === "string" || typeof v === "number").join(" ") : "";
  return `${c.title} ${c.product_title} ${c.category_name} ${c.code} ${specs}`.toLowerCase();
}

/**
 * Every word must match somewhere (any order; local words and plurals count -
 * see search-words.ts); score favours title hits. 0 = no match.
 */
export function matchScore(c: CatalogCampaign, q: string): number {
  const words = searchWords(q);
  if (words.length === 0) return q.trim() ? (haystack(c).includes(q.trim().toLowerCase()) ? 1 : 0) : 1;
  const hay = haystack(c);
  if (!words.every((w) => wordMatches(hay, w))) return 0;
  const title = `${c.title} ${c.product_title}`.toLowerCase();
  return words.reduce((s, w) => s + (wordMatches(title, w) ? 3 : 1), 0);
}

/** A category and all its descendants. */
export function categoryFamily(categories: Pick<ShopCategory, "id" | "parent">[], id: string): Set<string> {
  const family = new Set([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const c of categories) {
      if (c.parent && family.has(c.parent) && !family.has(c.id)) {
        family.add(c.id);
        grew = true;
      }
    }
  }
  return family;
}

/* ───────── Apply ───────── */

export interface CatalogResult {
  results: CatalogCampaign[];
  total: number;
  facets: {
    status: Record<StatusGroup, number>;
    categories: Record<string, number>;
    price: { min: number; max: number } | null;
    /** Campaigns arriving within each DELIVERY_OPTIONS window; empty when none has an estimate. */
    delivery: Record<number, number>;
  };
  /** How many results each active filter is hiding: `withoutPrice - total`. */
  hiddenBy: { price: number; status: number; category: number; delivery: number };
  /** When nothing matched the words as typed: the corrected query actually used ("refrigerator"). */
  corrected?: string | null;
}

type Filter = "q" | "status" | "category" | "price" | "delivery";

export function arrivesWithin(c: CatalogCampaign, days: number, now: Date): boolean {
  const to = c.estimated_delivery?.to;
  return Boolean(to) && Date.parse(to as string) - now.getTime() <= days * DAY_MS;
}

export function applyCatalog(
  all: CatalogCampaign[],
  query: CatalogQuery,
  ctx: { now: Date; categories: Pick<ShopCategory, "id" | "parent">[]; includeClosed?: boolean },
): CatalogResult {
  // Closed campaigns (failed in the last 30 days) only belong in search results.
  if (!ctx.includeClosed) all = all.filter((c) => isOpen(c, ctx.now));
  const family = query.category ? categoryFamily(ctx.categories, query.category) : null;
  const scores = new Map<string, number>();
  for (const c of all) scores.set(c.id, matchScore(c, query.q));
  // Nothing matched as typed: try likely typos fixed against the words on the shop.
  let corrected: string | null = null;
  if (query.q && ![...scores.values()].some((s) => s > 0)) {
    const fixed = correctQuery(query.q, vocabularyOf(all.flatMap((c) => [c.title, c.product_title ?? "", c.category_name ?? ""])));
    if (fixed && all.some((c) => matchScore(c, fixed) > 0)) {
      corrected = fixed;
      for (const c of all) scores.set(c.id, matchScore(c, fixed));
    }
  }

  const pass = (c: CatalogCampaign, skip: Filter | null): boolean => {
    if (skip !== "q" && query.q && (scores.get(c.id) ?? 0) === 0) return false;
    if (skip !== "status" && query.status.length && !query.status.some((g) => inStatus(c, g, ctx.now))) return false;
    if (skip !== "category" && family && !family.has(c.category_id)) return false;
    if (skip !== "price") {
      const p = priceOf(c);
      if (query.priceMin !== null && p < query.priceMin) return false;
      if (query.priceMax !== null && p > query.priceMax) return false;
    }
    if (skip !== "delivery" && query.deliveryDays !== null && !arrivesWithin(c, query.deliveryDays, ctx.now)) return false;
    return true;
  };

  const results = all.filter((c) => pass(c, null));
  const sorted = sortCampaigns(results, query.sort, ctx.now, scores);

  const status = Object.fromEntries(STATUSES.map((g) => [g, all.filter((c) => pass(c, "status") && inStatus(c, g, ctx.now)).length])) as Record<StatusGroup, number>;
  const categories: Record<string, number> = {};
  for (const c of all.filter((x) => pass(x, "category"))) categories[c.category_id] = (categories[c.category_id] ?? 0) + 1;
  const prices = all.filter((c) => pass(c, "price")).map(priceOf).filter(Number.isFinite);

  const delivery: Record<number, number> = {};
  if (all.some((c) => c.estimated_delivery?.to)) {
    for (const d of DELIVERY_OPTIONS) delivery[d] = all.filter((c) => pass(c, "delivery") && arrivesWithin(c, d, ctx.now)).length;
  }
  const without = (f: Filter) => all.filter((c) => pass(c, f)).length;
  return {
    results: sorted,
    total: sorted.length,
    facets: { status, categories, price: prices.length ? { min: Math.min(...prices), max: Math.max(...prices) } : null, delivery },
    corrected,
    hiddenBy: {
      price: query.priceMin !== null || query.priceMax !== null ? without("price") - sorted.length : 0,
      status: query.status.length ? without("status") - sorted.length : 0,
      category: family ? without("category") - sorted.length : 0,
      delivery: query.deliveryDays !== null ? without("delivery") - sorted.length : 0,
    },
  };
}

export function sortCampaigns(list: CatalogCampaign[], sort: SortKey, now: Date, scores?: Map<string, number>): CatalogCampaign[] {
  const deadline = (c: CatalogCampaign) => Date.parse(c.deadline);
  // Closed campaigns always sink to the bottom.
  const open = (c: CatalogCampaign) => (isOpen(c, now) ? 0 : 1);
  const by: Record<SortKey, (a: CatalogCampaign, b: CatalogCampaign) => number> = {
    closest: (a, b) => open(a) - open(b) || (moqReached(a) ? 1 : 0) - (moqReached(b) ? 1 : 0) || unitsLeft(a) - unitsLeft(b) || deadline(a) - deadline(b),
    closing: (a, b) => open(a) - open(b) || deadline(a) - deadline(b),
    new: (a, b) => open(a) - open(b) || Date.parse(b.published_at ?? "") - Date.parse(a.published_at ?? "") || deadline(b) - deadline(a),
    price_low: (a, b) => open(a) - open(b) || priceOf(a) - priceOf(b),
    price_high: (a, b) => open(a) - open(b) || priceOf(b) - priceOf(a),
    relevance: (a, b) => open(a) - open(b) || (scores?.get(b.id) ?? 0) - (scores?.get(a.id) ?? 0) || unitsLeft(a) - unitsLeft(b),
  };
  return [...list].sort((a, b) => by[sort](a, b) || a.id.localeCompare(b.id));
}
