import "server-only";

import { env } from "@/env";
import type { PasswordPolicy } from "@/lib/auth/password";

import { toPasswordPolicy, type RawPasswordPolicy } from "./flow";
import { ownSiteHref } from "@/lib/site-url";

/**
 * Public, unauthenticated facts the sign-in screens show: the hero stats and
 * support / feature config. Both endpoints are proposed (API gaps C6, C7).
 *
 * Rules:
 * - Never block sign-in. Each fetch has a hard 2s timeout and any failure
 *   degrades (stats → hidden tiles, config → env fallbacks + features off).
 * - Cached for 10 minutes at the Next data layer; these are the same for
 *   every visitor and change slowly.
 */

export interface PublicStats {
  liveCampaigns: number;
  /** 0–1. */
  targetHitRate: number;
  savedByBuyersGhs: number;
}

export interface PublicConfig {
  support: {
    whatsapp: string | null;
    email: string | null;
    /** E.164 digits, e.g. 233302901188 (H4). */
    phone: string | null;
    /** Opening hours in Ghana time (H4); null until configured - then no hours are shown. */
    hours: { days: number[]; open: string; close: string } | null;
    replyWithinMinutes: number | null;
  };
  /** "Report within 48 hours" (H10); null until configured. */
  damageReportHours: number | null;
  refundSlaDays: number;
  /** Buyer-cancel refund window in working days ("3–5 working days"). */
  cancelRefundDays: { min: number; max: number };
  /** "₵30 credit per successful referral"; null until the backend sends it (A15). */
  referralCreditGhs: number | null;
  /** Profile language choices (A6). */
  /** Languages a buyer can choose: code saved on the profile, name shown. */
  languages: { code: string; name: string }[];
  termsUrl: string | null;
  otpTtlMinutes: number;
  features: { google: boolean; emailCode: boolean; voiceCode: boolean };
  /** Present only when Google sign-in is switched on (GOOGLE_OAUTH_CLIENT_IDS on the backend). */
  googleClientId: string | null;
  passwordPolicy: PasswordPolicy;
}

const TIMEOUT_MS = 2000;
const REVALIDATE_S = 600;

async function publicGet<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${env.API_BASE_URL.replace(/\/$/, "")}${path}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      next: { revalidate: REVALIDATE_S },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

const num = (v: unknown): number | null => {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};

/** How many group buys are live right now (the phone tab bar's green dot on Live); null if unknown. */
export async function getLiveCount(): Promise<number | null> {
  const raw = await publicGet<Record<string, unknown>>("/api/v1/shop/stats/").catch(() => null);
  return raw ? num(raw.live_campaigns) : null;
}

export async function getPublicStats(): Promise<PublicStats | null> {
  const raw = await publicGet<Record<string, unknown>>("/api/v1/shop/stats/");
  if (!raw) return null;
  const live = num(raw.live_campaigns);
  const rate = num(raw.target_hit_rate);
  const saved = num(raw.saved_by_buyers_ghs);
  // All three or nothing - a half-filled strip reads as broken.
  if (live === null || rate === null || saved === null) return null;
  return { liveCampaigns: live, targetHitRate: rate, savedByBuyersGhs: saved };
}

export async function getPublicConfig(): Promise<PublicConfig> {
  const raw = await publicGet<{
    support?: { whatsapp?: string | null; email?: string | null; phone?: string | null; hours?: { days?: number[]; open?: string; close?: string } | null; reply_within_minutes?: number | null };
    damage_report_hours?: number | null;
    refund_sla_working_days?: number;
    cancel_refund_days?: { min?: number; max?: number };
    referral_credit_ghs?: number | string | null;
    languages?: Array<string | { code?: string; name?: string }>;
    terms_url?: string | null;
    otp_ttl_seconds?: number;
    features?: { google?: boolean; email_code?: boolean; voice_code?: boolean };
    google_client_id?: string | null;
    password_policy?: RawPasswordPolicy;
  }>("/api/v1/shop/config/");

  const whatsapp = (raw?.support?.whatsapp ?? env.NEXT_PUBLIC_SUPPORT_WHATSAPP ?? "").replace(/\D/g, "");
  const ttl = num(raw?.otp_ttl_seconds);
  return {
    support: {
      whatsapp: whatsapp || null,
      email: raw?.support?.email ?? env.NEXT_PUBLIC_SUPPORT_EMAIL ?? null,
      phone: (raw?.support?.phone ?? env.NEXT_PUBLIC_SUPPORT_PHONE ?? "").replace(/\D/g, "") || null,
      hours:
        raw?.support?.hours && typeof raw.support.hours.open === "string" && typeof raw.support.hours.close === "string"
          ? { days: Array.isArray(raw.support.hours.days) ? raw.support.hours.days : [1, 2, 3, 4, 5, 6], open: raw.support.hours.open, close: raw.support.hours.close }
          : null,
      replyWithinMinutes: num(raw?.support?.reply_within_minutes),
    },
    damageReportHours: num(raw?.damage_report_hours),
    refundSlaDays: num(raw?.refund_sla_working_days) ?? 5,
    cancelRefundDays: { min: num(raw?.cancel_refund_days?.min) ?? 3, max: num(raw?.cancel_refund_days?.max) ?? 5 },
    referralCreditGhs: raw?.referral_credit_ghs !== undefined && raw?.referral_credit_ghs !== null && Number.isFinite(Number(raw.referral_credit_ghs)) ? Number(raw.referral_credit_ghs) : null,
    languages: toLanguages(raw?.languages),
    // Own-domain URLs become paths, so the link follows the environment (localhost, preview, live).
    termsUrl: ownSiteHref(raw?.terms_url || env.NEXT_PUBLIC_TERMS_URL || "/terms", env.NEXT_PUBLIC_APP_URL),
    otpTtlMinutes: ttl ? Math.round(ttl / 60) : 10,
    googleClientId: raw?.features?.google === true && raw.google_client_id ? raw.google_client_id : null,
    passwordPolicy: toPasswordPolicy(raw?.password_policy),
    features: {
      google: raw?.features?.google === true && Boolean(raw.google_client_id),
      emailCode: raw?.features?.email_code === true,
      voiceCode: raw?.features?.voice_code === true,
    },
  };
}

const DEFAULT_LANGUAGES = [
  { code: "en", name: "English" },
  { code: "tw", name: "Twi" },
];
const NAME_TO_CODE: Record<string, string> = { english: "en", twi: "tw" };

/** shop/config sends [{code, name}]; older payloads sent names. Codes are what the profile stores. */
export function toLanguages(raw: unknown): { code: string; name: string }[] {
  if (!Array.isArray(raw) || !raw.length) return DEFAULT_LANGUAGES;
  const out: { code: string; name: string }[] = [];
  for (const l of raw) {
    if (typeof l === "string" && l.trim()) {
      const code = NAME_TO_CODE[l.trim().toLowerCase()] ?? l.trim().toLowerCase();
      out.push({ code, name: l.trim() });
    } else if (l && typeof l === "object" && typeof (l as { code?: unknown }).code === "string") {
      const o = l as { code: string; name?: unknown };
      out.push({ code: o.code, name: typeof o.name === "string" && o.name ? o.name : o.code.toUpperCase() });
    }
  }
  return out.length ? out : DEFAULT_LANGUAGES;
}
