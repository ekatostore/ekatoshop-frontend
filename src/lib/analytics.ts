/**
 * Site analytics (Umami Cloud - cookieless, free Hobby plan) plus the
 * first-touch traffic source used by the storefront funnel (Ops > conversion).
 *
 * Privacy: staff (/ops), payout links (/secure, token in the path) and API
 * routes are never sent; every query parameter except utm_* is stripped (they
 * can carry return paths, referral codes or tokens); external referrers are cut
 * to their origin. No names, phones or emails are ever sent as event data.
 */
export type AnalyticsData = Record<string, string | number | boolean>;

declare global {
  interface Window {
    umami?: { track: (name: string, data?: AnalyticsData) => void };
  }
}

const EXCLUDED = ["/ops", "/secure", "/api"];

const isExcluded = (path: string) => EXCLUDED.some((p) => path === p || path.startsWith(`${p}/`));

/** A tracked address with only utm_* parameters kept, or null if it must not be tracked at all. */
export function cleanUrl(url: string, origin: string): string | null {
  let u: URL;
  try {
    u = new URL(url, origin);
  } catch {
    return null;
  }
  if (u.origin !== new URL(origin).origin) return u.origin;   // someone else's page: origin only
  if (isExcluded(u.pathname)) return null;
  const kept = new URLSearchParams();
  for (const [k, v] of u.searchParams) if (k.startsWith("utm_")) kept.set(k, v);
  const q = kept.toString();
  const relative = !/^[a-z]+:\/\//i.test(url);
  const path = `${u.pathname}${q ? `?${q}` : ""}`;
  return relative ? path : `${u.origin}${path}`;
}

/** Umami's data-before-send hook: clean the page and referrer, or drop the hit. */
export function beforeSend(_type: string, payload: { url?: string; referrer?: string } & Record<string, unknown>) {
  const origin = typeof window === "undefined" ? "https://ekatostore.com" : window.location.origin;
  if (payload.url) {
    const url = cleanUrl(payload.url, origin);
    if (url === null) return null;
    payload.url = url;
  }
  if (payload.referrer) {
    const ref = cleanUrl(payload.referrer, origin);
    payload.referrer = ref ?? origin;   // an excluded page of ours: just our origin
  }
  return payload;
}

const SOURCES: Array<[RegExp, string]> = [
  [/(^|\.)(wa\.me|whatsapp\.com)$/, "whatsapp"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/, "facebook"],
  [/(^|\.)instagram\.com$/, "instagram"],
  [/(^|\.)(t\.co|twitter\.com|x\.com)$/, "x"],
  [/(^|\.)tiktok\.com$/, "tiktok"],
  [/(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com|yahoo\.com)$/, "search"],
];

/**
 * Where this visit came from, for the funnel's `channel` (max 16 chars):
 * utm_source wins, then ?ref= (a buyer's referral link), then the referring
 * site, else "organic". Pure, so it can be tested.
 */
export function channelFrom({ search, referrer, ownOrigin }: { search: string; referrer: string; ownOrigin: string }): string {
  const params = new URLSearchParams(search);
  const utm = (params.get("utm_source") ?? "").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 16);
  if (utm) return utm;
  if (params.get("ref")) return "referral";
  try {
    const host = new URL(referrer).hostname.toLowerCase();
    if (new URL(referrer).origin === ownOrigin) return "organic";
    for (const [pattern, name] of SOURCES) if (pattern.test(host)) return name;
    return "other_site";
  } catch {
    return "organic";
  }
}

const CHANNEL_KEY = "eka:channel";

/** First-touch channel for this browser session (remembered across pages). */
export function trafficChannel(): string {
  if (typeof window === "undefined") return "organic";
  try {
    const saved = sessionStorage.getItem(CHANNEL_KEY);
    if (saved) return saved;
    const channel = channelFrom({ search: window.location.search, referrer: document.referrer, ownOrigin: window.location.origin });
    sessionStorage.setItem(CHANNEL_KEY, channel);
    return channel;
  } catch {
    return "organic";
  }
}

/** Send a custom event (no-op when analytics is off or blocked). */
export function trackEvent(name: string, data?: AnalyticsData) {
  try {
    window.umami?.track(name, data);
  } catch {
    /* analytics must never break the page */
  }
}

/** Send an event once per browser session for this key (refreshing a page doesn't count twice). */
export function trackOnce(key: string, name: string, data?: AnalyticsData) {
  try {
    const k = `eka:tracked:${key}`;
    if (sessionStorage.getItem(k)) return;
    sessionStorage.setItem(k, "1");
  } catch {
    /* no storage: still send */
  }
  trackEvent(name, data);
}
