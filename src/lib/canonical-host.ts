/**
 * Everyone should use the real address (NEXT_PUBLIC_APP_URL). Two kinds of
 * host go to the same path there (308, permanent):
 * - <service>.onrender.com - behind Cloudflare, which hides the visitor's IP,
 *   and a duplicate copy as far as search engines are concerned;
 * - our previous domain, ekatostore.co (and www) - so every old link, flier,
 *   bookmark and search result lands on ekatostore.com.
 *
 * Never redirected: /api/health (Render's health check), the address the app
 * is configured on (so deploying this before switching NEXT_PUBLIC_APP_URL is
 * safe), and anything when the app runs on an onrender.com address (previews).
 */
const PREVIOUS_HOSTS = new Set(["ekatostore.co", "www.ekatostore.co"]);

export function canonicalRedirect(host: string | null | undefined, pathname: string, search: string, appUrl: string | undefined): string | null {
  if (!host || !appUrl) return null;
  let app: URL;
  try {
    app = new URL(appUrl);
  } catch {
    return null;
  }
  const bareHost = host.split(":")[0]!.toLowerCase();
  if (!bareHost.endsWith(".onrender.com") && !PREVIOUS_HOSTS.has(bareHost)) return null;
  if (app.hostname.endsWith(".onrender.com") || bareHost === app.hostname) return null;
  if (pathname === "/api/health" || pathname.startsWith("/api/health/")) return null;
  return `${app.origin}${pathname}${search}`;
}
