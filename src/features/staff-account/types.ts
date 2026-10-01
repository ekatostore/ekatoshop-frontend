/** Staff account & security - wireframe 42 (+ My notifications, Sessions). */

/** Parsed from the user agent by the backend. */
export type DeviceType = "app" | "mobile" | "tablet" | "desktop" | "bot" | "unknown";

export interface DeviceInfo {
  type: DeviceType;
  browser?: string | null;
  browser_version?: string | null;
  os?: string | null;
  os_version?: string | null;
  brand?: string | null;
  model?: string | null;
}

/**
 * Where an IP geolocates, from the backend's local database. Rows located at
 * listing time carry the full breakdown; stored rows only `label` and
 * `country_code`. "Local network" for private IPs (no country).
 */
export interface LocationInfo {
  label: string;
  city?: string | null;
  region?: string | null;
  country?: string | null;
  country_code?: string | null;
}

/** A session as auth/staff/sessions/ and auth/staff/users/{id}/sessions/ return it. */
export interface ApiSession {
  id: string;
  ip: string | null;
  user_agent: string;
  last_active_at: string;
  created_at: string;
  current: boolean;
  /** "Apple iPhone · Mobile Safari 17 · iOS 17.5". */
  device?: string | null;
  device_info?: DeviceInfo | null;
  /** "Accra, GH" · "Local network" · null when the backend has no location database. */
  location?: string | null;
  location_info?: LocationInfo | null;
}

export interface StaffSession {
  id: string;
  /** Pre-formatted by the backend, e.g. "Apple iPhone · Mobile Safari 17 · iOS 17.5". */
  device?: string | null;
  device_info?: DeviceInfo | null;
  user_agent?: string;
  ip?: string | null;
  location?: string | null;
  location_info?: LocationInfo | null;
  created_at?: string;
  last_used: string;
  current: boolean;
}

export interface TwoFactorState {
  method: "authenticator" | "sms" | "none";
  active: boolean;
  /** Null when the endpoint doesn't report it. */
  backup_codes_remaining: number | null;
  backup_codes_total: number | null;
  recovery_phone?: string;
  /** True when the signed-in staff member's role mandates 2FA. */
  required: boolean;
}

export interface StaffAccount {
  full_name: string;
  email: string;
  /** Profile photo; null → initials. */
  avatar_url?: string | null;
  phone?: string;
  role?: string;
  language: string;
  timezone: string;
  password_changed_at?: string;
  two_factor: TwoFactorState;
  sessions: StaffSession[];
}

/** Where the account came from: the full endpoint, or assembled from auth/staff/me + sessions. */
export type AccountSource = "full" | "basic";

export type AlertChannel = "badge" | "email" | "push" | "sms";

export interface MyNotificationPrefs {
  channels: { email: boolean; push: boolean; sms: boolean };
  /** Alert key → channels it reaches you on. */
  alerts: Record<string, Partial<Record<AlertChannel, boolean>>>;
  digest: { enabled: boolean; time: string; days: "weekdays" | "daily" };
  quiet_hours: { enabled: boolean; start: string; end: string };
}

export interface LoginEvent {
  id: string;
  at: string;
  user_agent?: string;
  device?: string | null;
  device_info?: DeviceInfo | null;
  ip?: string | null;
  location?: string | null;
  country_code?: string | null;
  method?: "password_2fa" | "password" | "backup_code" | "invite" | "reset";
  result: "success" | "failed_password" | "failed_2fa" | "blocked";
}
