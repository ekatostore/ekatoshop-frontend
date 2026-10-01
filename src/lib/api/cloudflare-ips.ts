/**
 * Cloudflare's published edge ranges (https://www.cloudflare.com/ips/). Render
 * puts Cloudflare in front of *.onrender.com, so for those requests the hop
 * Render reports is a Cloudflare server, and the visitor is in CF-Connecting-IP.
 * We only believe that header when the hop really is Cloudflare - otherwise
 * anyone could send it straight to Render and pick their own IP.
 * Pure (no Next imports), so it's unit tested.
 */
const V4 = [
  "173.245.48.0/20", "103.21.244.0/22", "103.22.200.0/22", "103.31.4.0/22", "141.101.64.0/18",
  "108.162.192.0/18", "190.93.240.0/20", "188.114.96.0/20", "197.234.240.0/22", "198.41.128.0/17",
  "162.158.0.0/15", "104.16.0.0/13", "104.24.0.0/14", "172.64.0.0/13", "131.0.72.0/22",
];
const V6 = [
  "2400:cb00::/32", "2606:4700::/32", "2803:f800::/32", "2405:b500::/32",
  "2405:8100::/32", "2a06:98c0::/29", "2c0f:f248::/32",
];

function v4ToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let n = 0;
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null;
    const v = Number(p);
    if (v > 255) return null;
    n = n * 256 + v;
  }
  return n;
}

function inV4(ip: string, cidr: string): boolean {
  const [base, bitsRaw] = cidr.split("/");
  const a = v4ToInt(ip);
  const b = v4ToInt(base ?? "");
  const bits = Number(bitsRaw);
  if (a === null || b === null) return false;
  const size = 2 ** (32 - bits);
  return Math.floor(a / size) === Math.floor(b / size);
}

/** 128-character bit string for an IPv6 address, or null. */
function v6Bits(ip: string): string | null {
  const [head = "", tail, extra] = ip.toLowerCase().split("::");
  if (extra !== undefined) return null;
  const h = head ? head.split(":") : [];
  const t = tail !== undefined && tail ? tail.split(":") : [];
  const fill = tail !== undefined ? 8 - h.length - t.length : 0;
  if (fill < 0 || (tail === undefined && h.length !== 8)) return null;
  const groups = [...h, ...Array<string>(fill).fill("0"), ...t];
  if (groups.length !== 8 || groups.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) return null;
  return groups.map((g) => parseInt(g, 16).toString(2).padStart(16, "0")).join("");
}

function inV6(ip: string, cidr: string): boolean {
  const [base, bitsRaw] = cidr.split("/");
  const a = v6Bits(ip);
  const b = v6Bits(base ?? "");
  const bits = Number(bitsRaw);
  return Boolean(a && b && a.slice(0, bits) === b.slice(0, bits));
}

export function isCloudflareIp(ip: string | null | undefined): boolean {
  if (!ip) return false;
  return ip.includes(":") ? V6.some((c) => inV6(ip, c)) : V4.some((c) => inV4(ip, c));
}
