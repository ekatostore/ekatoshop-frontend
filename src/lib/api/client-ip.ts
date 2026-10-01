/**
 * Who is really on the other end. Every call the Next server makes to Django
 * (BFF proxy, Server Actions, RSC reads) originates from this server, so
 * without help Django would record our IP and Node's HTTP client on every
 * session. These helpers pick the visitor's IP and user agent out of the
 * incoming request so they can be forwarded as `X-Forwarded-For` and
 * `X-Forwarded-User-Agent`. Django only honours those from TRUSTED_PROXY_IPS.
 *
 * Pure - no Next imports - so it's unit tested.
 */

import { isCloudflareIp } from "./cloudflare-ips";

export const FORWARDED_UA_HEADER = "x-forwarded-user-agent";

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;
const IPV6 = /^[0-9a-f:.]+$/i;

/**
 * Tidy one address: drop an IPv4 port ("1.2.3.4:5678"), IPv6 brackets
 * ("[::1]:443") and the IPv4-mapped prefix ("::ffff:1.2.3.4"). Anything that
 * still isn't an IP is discarded rather than passed upstream.
 */
export function normalizeIp(raw: string): string | null {
  let ip = raw.trim();
  if (!ip) return null;
  const bracketed = /^\[([^\]]+)\](?::\d+)?$/.exec(ip);
  if (bracketed?.[1]) ip = bracketed[1];
  else if (/^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(ip)) ip = ip.slice(0, ip.lastIndexOf(":"));
  if (/^::ffff:\d{1,3}(\.\d{1,3}){3}$/i.test(ip)) ip = ip.slice(7);
  if (IPV4.test(ip)) return ip;
  return ip.includes(":") && IPV6.test(ip) ? ip.toLowerCase() : null;
}

/**
 * The visitor's IP. `trustedHops` is how many proxies sit in front of Next and
 * append to X-Forwarded-For (NGINX `$proxy_add_x_forwarded_for`, a load
 * balancer…). The client is that many entries from the right; anything to the
 * left of it was supplied by the browser and can't be trusted. One hop covers
 * Vercel (which overwrites the header), a single NGINX, and `next dev` (which
 * fills the header from the socket when it's absent).
 */
export function clientIpFrom(headers: Headers, trustedHops = 1): string | null {
  const chain = (headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  if (chain.length > 0) {
    const entry = chain[Math.max(0, chain.length - Math.max(1, trustedHops))];
    const hop = entry ? normalizeIp(entry) : null;
    // Through Cloudflare (Render fronts *.onrender.com with it), that hop is a
    // Cloudflare server; the visitor is in CF-Connecting-IP. Believed only when
    // the hop really is Cloudflare, so it can't be faked by sending the header.
    if (isCloudflareIp(hop)) {
      const cf = normalizeIp(headers.get("cf-connecting-ip") ?? "");
      if (cf) return cf;
    }
    return hop;
  }
  const real = headers.get("x-real-ip");
  return real ? normalizeIp(real) : null;
}

/** Headers to add to an upstream Django request on behalf of this visitor. */
export function forwardedClientHeaders(source: Headers, trustedHops = 1): Record<string, string> {
  const out: Record<string, string> = {};
  const ip = clientIpFrom(source, trustedHops);
  if (ip) out["x-forwarded-for"] = ip;
  const ua = source.get("user-agent");
  if (ua) out[FORWARDED_UA_HEADER] = ua;
  return out;
}
