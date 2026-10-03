/**
 * Links to our own site, made environment-proof. Settings (like the company
 * terms URL) are often saved as absolute production addresses - 
 * "https://ekatostore.com/terms" - which would send a developer on localhost
 * (or a preview deploy) to the live site. Own-domain URLs become relative
 * paths, so they open on whatever environment you're in; anything else
 * (another site, a Google Doc) is left as it is.
 */
// Ours: ekatostore.com, plus the previous ekatostore.co (old links in settings still count).
const OWN_HOSTS = new Set(["ekatostore.com", "www.ekatostore.com", "ekatostore.co", "www.ekatostore.co"]);

export function ownSiteHref(url: string | null | undefined, appUrl?: string | null): string | null {
  const raw = (url ?? "").trim();
  if (!raw) return null;
  if (raw.startsWith("/")) return raw;
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return raw;
  }
  let appHost: string | null = null;
  try {
    appHost = appUrl ? new URL(appUrl).host : null;
  } catch {
    appHost = null;
  }
  if (OWN_HOSTS.has(parsed.host) || (appHost && parsed.host === appHost)) {
    return `${parsed.pathname}${parsed.search}${parsed.hash}` || "/";
  }
  return raw;
}
