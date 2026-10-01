import { CUSTOMER_PASSWORD_POLICY, type PasswordPolicy } from "@/lib/auth/password";

import type { ActionError } from "./types";

/**
 * Pure rules behind the customer auth screens - no React, unit tested.
 */

/* ───────── Code-entry states ───────── */

/**
 * What a code screen should show after a failed check:
 *   wrong    "That code didn't work" - red boxes, attempts left
 *   expired  "That code has expired" - offer a new one
 *   locked   "Too many attempts" - a separate panel with a try-again time
 *   error    anything else - a banner, boxes stay as they were
 */
export type CodePhase = "entry" | "wrong" | "expired" | "locked" | "error";

export function codePhaseFor(error: ActionError | null): CodePhase {
  if (!error) return "entry";
  switch (error.code) {
    case "invalid_code":
      return "wrong";
    case "code_expired":
    case "no_challenge": // nothing outstanding to check against - same remedy
      return "expired";
    case "code_locked":
      return "locked";
    default:
      return "error";
  }
}

/** When a lock lifts: `locked_until` if sent, else now + `retry_after`. */
export function lockDeadline(error: Pick<ActionError, "lockedUntil" | "retryAfter">, now: Date): Date | null {
  if (error.lockedUntil) {
    const at = Date.parse(error.lockedUntil);
    if (Number.isFinite(at)) return new Date(at);
  }
  if (typeof error.retryAfter === "number" && error.retryAfter > 0) {
    return new Date(now.getTime() + error.retryAfter * 1000);
  }
  return null;
}

/** "You have 2 attempts left before we lock verification for 15 minutes." */
export function attemptsSentence(attemptsRemaining: number | undefined, what = "verification"): string {
  if (typeof attemptsRemaining !== "number") return "Check the code and try again.";
  if (attemptsRemaining <= 0) return `That was the last try before we pause ${what} for 15 minutes.`;
  const n = attemptsRemaining;
  return `You have ${n} attempt${n === 1 ? "" : "s"} left before we pause ${what} for 15 minutes.`;
}

/* ───────── Phone display ───────── */

/** "+233245517788" → "+233 24 551 7788" (Ghana); other numbers pass through. */
export function formatPhoneIntl(e164: string): string {
  const m = /^\+233(\d{2})(\d{3})(\d{4})$/.exec(e164);
  return m ? `+233 ${m[1]} ${m[2]} ${m[3]}` : e164;
}

/* ───────── Support ───────── */

export interface SupportContacts {
  whatsapp: string | null;
  email: string | null;
}

/** WhatsApp chat (preferred - it's how buyers already talk to us), else email, else nothing. */
export function supportHref(support: SupportContacts, message = "Hi, I need help signing in to Ekatostore."): string | null {
  const digits = support.whatsapp?.replace(/\D/g, "");
  if (digits) return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
  if (support.email) return `mailto:${support.email}?subject=${encodeURIComponent("Help signing in")}`;
  return null;
}

/* ───────── Hero ───────── */

export type HeroKey = "start" | "signup" | "signin" | "reset" | "updated";

export function heroCopy(key: HeroKey, refundSlaDays: number): { title: string; body: string } {
  switch (key) {
    case "start":
      return {
        title: "Buy together.\nPay import prices.",
        body: `Commit to a group order, pay once, and lock the tier price of the moment you joined. If the group doesn’t reach its target by the deadline, you’re refunded in full within ${refundSlaDays} working days.`,
      };
    case "signup":
      return {
        title: "Buy together.\nPay import prices.",
        body: "Create an account to join a group order, lock your tier price, and get refunded automatically if a group never fills.",
      };
    case "signin":
      return {
        title: "Welcome back.",
        body: "Your open commitments, tier prices and refund status are all where you left them.",
      };
    case "reset":
      return {
        title: "Back in a minute.",
        body: "Reset your password with a code to your phone. Your orders and held funds aren’t touched.",
      };
    case "updated":
      return {
        title: "Back in.",
        body: "Your tier prices, held funds and refund timelines are exactly where they were.",
      };
  }
}

/** 1_300_000 → "₵1.3m", 84_500 → "₵84.5k", 950 → "₵950". */
export function compactCedis(value: number): string {
  const trim = (n: number) => (Math.round(n * 10) / 10).toString();
  if (value >= 1_000_000) return `₵${trim(value / 1_000_000)}m`;
  if (value >= 1_000) return `₵${trim(value / 1_000)}k`;
  return `₵${Math.round(value)}`;
}

/* ───────── Forms ───────── */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const isEmail = (value: string): boolean => EMAIL.test(value.trim());

/** Reset steps live in the URL (`?step=`) so the phone's back button walks back through them. */
export type ResetStep = "identify" | "code" | "password";

/** A step whose data is missing (e.g. a refresh on `?step=password`) falls back to the start. */
export function resolveResetStep(requested: string | null, state: { phone: boolean; code: boolean }): ResetStep {
  if (requested === "password" && state.phone && state.code) return "password";
  if ((requested === "code" || requested === "password") && state.phone) return "code";
  return "identify";
}

/** sessionStorage handoff: devices the reset signed out, read by /password-updated. */
export const REVOKED_KEY = "eka:revoked-sessions";

/** sessionStorage handoff: the Google ticket waiting for a phone (backend: 15-minute life). */
export const GOOGLE_TICKET_KEY = "eka:google-ticket";
export const GOOGLE_TICKET_TTL_MS = 15 * 60_000;

export interface GoogleTicket {
  ticket: string;
  fullName: string;
  email: string;
  at: number;
}

/** A stored ticket, or null if it's missing, malformed or older than the TTL. */
export function readGoogleTicket(raw: string | null, now: number): GoogleTicket | null {
  if (!raw) return null;
  try {
    const t = JSON.parse(raw) as Partial<GoogleTicket>;
    if (typeof t.ticket !== "string" || !t.ticket || typeof t.at !== "number") return null;
    if (now - t.at > GOOGLE_TICKET_TTL_MS || t.at > now + 60_000) return null;
    return { ticket: t.ticket, fullName: t.fullName ?? "", email: t.email ?? "", at: t.at };
  } catch {
    return null;
  }
}

/* ───────── Password policy (from shop/config) ───────── */

export interface RawPasswordPolicy {
  min_length?: number;
  require_number?: boolean;
  require_capital?: boolean;
}

/** The backend's customer password rules, or the designed ones if it didn't say. */
export function toPasswordPolicy(raw: RawPasswordPolicy | null | undefined): PasswordPolicy {
  const min = typeof raw?.min_length === "number" && raw.min_length >= 6 ? raw.min_length : CUSTOMER_PASSWORD_POLICY.minLength;
  return {
    minLength: min,
    requireNumber: raw?.require_number ?? CUSTOMER_PASSWORD_POLICY.requireNumber,
    requireCapital: raw?.require_capital ?? CUSTOMER_PASSWORD_POLICY.requireCapital,
    suggestSymbol: false,
  };
}

/* ───────── Email confirmation link ───────── */

/**
 * What the /verify-email page shows after posting the token:
 *   confirmed  200
 *   invalid    token_invalid - bad, expired (48h) or replaced by a newer link
 *   retry      anything else (offline, 5xx, throttled) - the link may be fine
 */
export type EmailLinkOutcome = "confirmed" | "invalid" | "retry";

export function emailLinkOutcome(result: { ok: true } | { ok: false; error: Pick<ActionError, "code"> }): EmailLinkOutcome {
  if (result.ok) return "confirmed";
  return result.error.code === "token_invalid" ? "invalid" : "retry";
}
