import type { LocationInfo } from "./types";

/** What the backend returns for private / loopback IPs. */
export const LOCAL_NETWORK = "Local network";

export interface Locatable {
  location?: string | null;
  location_info?: LocationInfo | null;
  /** Sign-in history rows carry the code at the top level. */
  country_code?: string | null;
  ip?: string | null;
}

export interface Place {
  /** "Accra, GH" · "Local network" · null when the backend couldn't locate it. */
  label: string | null;
  /** Lower-case ISO-2 for the flag, or null. */
  flag: string | null;
  /** "Accra, Greater Accra, Ghana" when the fuller breakdown is known. */
  detail: string | null;
  local: boolean;
}

/** Location of a session or sign-in, ready to render. Pure. */
export function placeOf(x: Locatable): Place {
  const label = x.location_info?.label?.trim() || x.location?.trim() || null;
  const code = (x.location_info?.country_code ?? x.country_code ?? "").trim();
  const info = x.location_info;
  const parts = [info?.city, info?.region, info?.country].filter((p): p is string => Boolean(p?.trim()));
  const detail = parts.length > 1 ? parts.join(", ") : null;
  return {
    label,
    flag: /^[a-z]{2}$/i.test(code) ? code.toLowerCase() : null,
    detail: detail && detail !== label ? detail : null,
    local: label === LOCAL_NETWORK,
  };
}

/** One-line text for places a flag can't go: "Accra, GH · 41.66.200.12". */
export function placeText(x: Locatable, empty = "Location unknown"): string {
  return [placeOf(x).label, x.ip].filter(Boolean).join(" · ") || empty;
}

/** True when any row was located from the IP database (so the attribution applies). */
export function anyGeolocated(rows: Locatable[]): boolean {
  return rows.some((r) => {
    const p = placeOf(r);
    return Boolean(p.label) && !p.local;
  });
}
