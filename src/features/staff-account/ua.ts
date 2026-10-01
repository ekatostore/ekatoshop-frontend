import type { ApiSession, DeviceType, StaffAccount, StaffSession } from "./types";

export type DeviceKind = "desktop" | "phone" | "tablet" | "app" | "bot" | "unknown";

const KIND: Record<DeviceType, DeviceKind> = {
  app: "app",
  mobile: "phone",
  tablet: "tablet",
  desktop: "desktop",
  bot: "bot",
  unknown: "unknown",
};

/**
 * Label and icon kind for a session or sign-in. The backend's parsed `device`
 * ("Apple iPhone · Mobile Safari 17 · iOS 17.5") and `device_info.type` win;
 * the local user-agent guess below is only the fallback for older rows.
 */
export function sessionDevice(s: {
  device?: string | null;
  device_info?: { type: DeviceType } | null;
  user_agent?: string | null;
}): { label: string; kind: DeviceKind } {
  const guess = describeDevice(s.user_agent);
  return {
    label: s.device?.trim() || guess.label,
    kind: (s.device_info && KIND[s.device_info.type]) || guess.kind,
  };
}

/** API session → the shape the account screens render. */
export function fromApiSession(s: ApiSession): StaffSession {
  return {
    id: s.id,
    user_agent: s.user_agent,
    ip: s.ip,
    device: s.device ?? null,
    device_info: s.device_info ?? null,
    location: s.location ?? null,
    location_info: s.location_info ?? null,
    created_at: s.created_at,
    last_used: s.last_active_at,
    current: s.current,
  };
}

/**
 * GET ops/me/account/ → the account the screens render. Its sessions arrive in
 * the API shape (last_active_at), so they go through fromApiSession like every
 * other session list - otherwise each one lacks last_used.
 */
export function fromApiAccount(raw: Omit<StaffAccount, "sessions"> & { sessions?: ApiSession[] | null }): StaffAccount {
  return { ...raw, sessions: (raw.sessions ?? []).map(fromApiSession) };
}

/**
 * Fallback: "Mac · Chrome" from a raw user agent, as close as the UA allows.
 * Browsers don't reveal the Mac model, so desktops read "Mac · Chrome". Pure.
 */
export function describeDevice(ua: string | undefined | null): { label: string; kind: DeviceKind } {
  const s = ua ?? "";
  if (!s) return { label: "Unknown device", kind: "unknown" };
  // The Ops app identifies as `EkatoshopOps/<ver>` (pre-rename builds) or `EkatostoreOps/<ver>` - accept both.
  if (/Ekato(?:shop|store) ?Ops/i.test(s)) {
    const os = /iPhone|iOS/i.test(s) ? "iPhone" : /Android/i.test(s) ? "Android" : "Phone";
    return { label: `${os} · Ekatostore Ops`, kind: "app" };
  }
  const browser = /Edg\//.test(s)
    ? "Edge"
    : /OPR\//.test(s)
      ? "Opera"
      : /Firefox\//.test(s)
        ? "Firefox"
        : /Chrome\//.test(s)
          ? "Chrome"
          : /Safari\//.test(s)
            ? "Safari"
            : "Browser";
  if (/iPad/.test(s)) return { label: `iPad · ${browser}`, kind: "tablet" };
  if (/iPhone/.test(s)) return { label: `iPhone · ${browser}`, kind: "phone" };
  if (/Android/.test(s)) return { label: `${/Mobile/.test(s) ? "Android phone" : "Android tablet"} · ${browser}`, kind: /Mobile/.test(s) ? "phone" : "tablet" };
  if (/Macintosh|Mac OS X/.test(s)) return { label: `Mac · ${browser}`, kind: "desktop" };
  if (/Windows/.test(s)) return { label: `Windows PC · ${browser}`, kind: "desktop" };
  if (/Linux/.test(s)) return { label: `Linux · ${browser}`, kind: "desktop" };
  return { label: browser, kind: "desktop" };
}

/** "This session" / "2 hours ago" / "3 days ago" / "14 Sep" ("Unknown" for a missing date - never a crash). */
export function lastUsedLabel(iso: string | null | undefined, current: boolean, now: Date = new Date()): string {
  if (current) return "This session";
  const at = iso ? new Date(iso) : null;
  if (!at || Number.isNaN(at.getTime())) return "Unknown";
  const mins = Math.max(0, Math.round((now.getTime() - at.getTime()) / 60000));
  if (mins < 2) return "Just now";
  if (mins < 60) return `${mins} minutes ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  if (days < 8) return `${days} day${days === 1 ? "" : "s"} ago`;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(at).replace("Sept", "Sep");
}
