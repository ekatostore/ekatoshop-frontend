/**
 * Everyone should use the real address. Render also serves the site at
 * <service>.onrender.com - behind Cloudflare, which hides the visitor's IP, and
 * a duplicate copy as far as search engines are concerned. Requests there go
 * to the same path on NEXT_PUBLIC_APP_URL (308, permanent).
 *
 * Never redirected: /api/health (Render's health check), and anything when the
 * app itself is configured on an onrender.com address (previews).
 */
export function canonicalRedirect(host: string | null | undefined, pathname: string, search: string, appUrl: string | undefined): string | null {
  if (!host || !appUrl) return null;
  let app: URL;
  try {
    app = new URL(appUrl);
  } catch {
    return null;
  }
  const bareHost = host.split(":")[0]!.toLowerCase();
  if (!bareHost.endsWith(".onrender.com")) return null;
  if (app.hostname.endsWith(".onrender.com") || bareHost === app.hostname) return null;
  if (pathname === "/api/health" || pathname.startsWith("/api/health/")) return null;
  return `${app.origin}${pathname}${search}`;
}
