import "server-only";

import { rawServerJson } from "@/lib/api/raw-server";
import { serverApi, unwrap } from "@/lib/api/server";

import type { AccountSource, ApiSession, LoginEvent, MyNotificationPrefs, StaffAccount } from "./types";
import { fromApiAccount, fromApiSession } from "./ua";

/**
 * The signed-in staff member's account. Proposed GET ops/me/account/ first;
 * until it exists, assembled from the live GET auth/staff/me/ and
 * GET auth/staff/sessions/ so the page always renders (phone, language,
 * timezone and 2FA details then show their defaults).
 */
export async function getStaffAccount(): Promise<{ account: StaffAccount; source: AccountSource }> {
  const full = await rawServerJson<Parameters<typeof fromApiAccount>[0]>("staff", "/api/v1/ops/me/account/").catch(() => null);
  // Sessions come back in the API shape: map them like the fallback does (each needs last_used).
  if (full?.email) return { account: fromApiAccount(full), source: "full" };

  const api = await serverApi("staff");
  const [me, sessions] = await Promise.all([
    unwrap(api.GET("/api/v1/auth/staff/me/")) as Promise<{ full_name: string; email: string; role: string | null; two_factor_enabled: boolean }>,
    unwrap(api.GET("/api/v1/auth/staff/sessions/"))
      .then((d) => (Array.isArray(d) ? d : ((d as { results?: ApiSession[] }).results ?? [])) as ApiSession[])
      .catch(() => [] as ApiSession[]),
  ]);
  return {
    source: "basic",
    account: {
      full_name: me.full_name,
      email: me.email,
      role: me.role ?? undefined,
      language: "en",
      timezone: "Africa/Accra",
      two_factor: {
        method: me.two_factor_enabled ? "sms" : "none",
        active: me.two_factor_enabled,
        backup_codes_remaining: null,
        backup_codes_total: null,
        required: false,
      },
      sessions: sessions.map(fromApiSession),
    },
  };
}

/** Proposed GET ops/me/notifications/ - null until it exists (the tab then starts from team defaults). */
export function getMyNotificationPrefs(): Promise<MyNotificationPrefs | null> {
  return rawServerJson<MyNotificationPrefs>("staff", "/api/v1/ops/me/notifications/").catch(() => null);
}

/** GET ops/me/login-history/?days=30 - entries carry location, country_code and device_info. Null if unavailable. */
export async function getLoginHistory(): Promise<LoginEvent[] | null> {
  const data = await rawServerJson<LoginEvent[] | { results: LoginEvent[] }>("staff", "/api/v1/ops/me/login-history/", { query: { days: 30 } }).catch(() => null);
  if (!data) return null;
  return Array.isArray(data) ? data : data.results;
}
