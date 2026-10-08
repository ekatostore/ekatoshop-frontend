"use server";

import { toApiError } from "@/lib/api/errors";
import { rawServerCall } from "@/lib/api/raw-server";
import { authApi, serverApi, unwrap } from "@/lib/api/server";
import { clearSession, setSession } from "@/lib/auth/session";

import type {
  ActionError,
  ActionResult,
  CustomerEntryResult,
} from "./types";

/**
 * Customer auth actions. These are the only things that talk to the
 * session-minting endpoints (which the BFF proxy blocks), so the Django token
 * is set into an httpOnly cookie here, server-side, and never reaches the
 * browser. Each action returns a serializable ActionResult; on success that
 * either carries data the next step needs or is empty (the cookie is the
 * result). Navigation happens on the client so multi-step flows stay in the
 * client's hands.
 */

function fail(error: unknown): { ok: false; error: ActionError } {
  const api = toApiError(error);
  return {
    ok: false,
    error: {
      code: api.code,
      detail: api.detail,
      fieldErrors: api.fieldErrors,
      attemptsRemaining: api.attemptsRemaining,
      retryAfter: api.retryAfter,
      resendAvailableIn: api.resendAvailableIn,
      lockedUntil: api.lockedUntil,
      // 428 challenge_required / challenge_failed carry site_key + reason here.
      body: api.body,
    },
  };
}

/** Adds `challenge_token` (Cloudflare Turnstile) when the client has one. */
function withToken<T extends object>(body: T, challengeToken?: string): T {
  return challengeToken ? Object.assign({}, body, { challenge_token: challengeToken }) : body;
}

// --- Phone-first entry (screen 40) --------------------------------------------

/** Decide login vs verify vs signup from the number alone. */
export async function startCustomerAuth(
  phone: string,
  challengeToken?: string,
): Promise<ActionResult<CustomerEntryResult>> {
  try {
    const data = await unwrap(
      authApi().POST("/api/v1/auth/customer/start/", { body: withToken({ phone }, challengeToken) }),
    );
    return {
      ok: true,
      data: {
        action: data.action,
        resendAvailableIn: data.resend_available_in,
        maskedPhone: data.masked_phone ?? null,
        // Countries we can't text: the code goes by email (sent_to = masked email).
        codeChannel: (data as { code_channel?: "sms" | "email" }).code_channel ?? "sms",
        sentTo: (data as { sent_to?: string | null }).sent_to ?? null,
        emailRequired: Boolean((data as { email_required?: boolean }).email_required),
      },
    };
  } catch (error) {
    return fail(error);
  }
}

// --- Sign up (screen 38) ------------------------------------------------------

export interface SignupInput {
  full_name: string;
  phone: string;
  password?: string;
  momo_payout_number?: string;
  email?: string;
  preferred_channel?: "sms" | "push" | "whatsapp" | "email";
  language?: "en" | "tw";
  referral_code?: string;
  /** Proposed (gap C4): recorded with terms version + time. Ignored by DRF until accepted. */
  accepted_terms?: boolean;
  /** Proposed (gap C4): WhatsApp marketing consent. */
  marketing_whatsapp_opt_in?: boolean;
}

/**
 * Creates the account and sends a verification code. A brand-new number is a
 * 201; an existing *unverified* number is a 200 with a fresh code (not a dead
 * end); an existing *verified* number is a 409 the client routes to sign-in.
 */
export async function customerSignup(
  input: SignupInput,
  challengeToken?: string,
): Promise<ActionResult<{ resendAvailableIn: number; codeChannel: "sms" | "email"; sentTo: string | null }>> {
  try {
    const data = await unwrap(
      authApi().POST("/api/v1/auth/customer/signup/", {
        // Object.assign keeps the schema check on the known fields while adding
        // the consent fields the generated schema doesn't have yet (gap C4).
        body: Object.assign(
          {
            full_name: input.full_name,
            phone: input.phone,
            ...(input.password ? { password: input.password } : {}),
            ...(input.momo_payout_number ? { momo_payout_number: input.momo_payout_number } : {}),
            ...(input.email ? { email: input.email } : {}),
            preferred_channel: input.preferred_channel ?? "sms",
            language: input.language ?? "en",
            referral_code: input.referral_code ?? "",
          } as const,
          {
            accepted_terms: input.accepted_terms ?? false,
            marketing_whatsapp_opt_in: input.marketing_whatsapp_opt_in ?? false,
            ...(challengeToken ? { challenge_token: challengeToken } : {}),
          },
        ),
      }),
    );
    const dest = data as { code_channel?: "sms" | "email"; sent_to?: string | null };
    return {
      ok: true,
      data: { resendAvailableIn: data.resend_available_in ?? 0, codeChannel: dest.code_channel ?? "sms", sentTo: dest.sent_to ?? null },
    };
  } catch (error) {
    return fail(error);
  }
}

// --- Verify (screen 39) -------------------------------------------------------

/** Signup verification. Auto-logs-in on success (sets the customer cookie). */
export async function verifyCustomerPhone(
  phone: string,
  code: string,
): Promise<ActionResult> {
  try {
    const data = await unwrap(
      authApi().POST("/api/v1/auth/customer/verify-phone/", { body: { phone, code } }),
    );
    await setSession("customer", data.token, { expiresAt: data.expires_at, remember: true });
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

export async function resendVerification(
  phone: string,
  challengeToken?: string,
): Promise<ActionResult<{ resendAvailableIn: number }>> {
  try {
    const data = await unwrap(
      authApi().POST("/api/v1/auth/customer/verify-phone/resend/", { body: withToken({ phone }, challengeToken) }),
    );
    return { ok: true, data: { resendAvailableIn: data.resend_available_in ?? 0 } };
  } catch (error) {
    return fail(error);
  }
}

// --- Passwordless login (OTP) -------------------------------------------------

export async function requestCustomerOtp(
  phone: string,
  challengeToken?: string,
): Promise<ActionResult<{ resendAvailableIn: number }>> {
  try {
    const data = await unwrap(
      authApi().POST("/api/v1/auth/customer/otp/request/", { body: withToken({ phone }, challengeToken) }),
    );
    return { ok: true, data: { resendAvailableIn: data.resend_available_in ?? 0 } };
  } catch (error) {
    return fail(error);
  }
}

export async function verifyCustomerOtp(
  phone: string,
  code: string,
): Promise<ActionResult> {
  try {
    const data = await unwrap(
      authApi().POST("/api/v1/auth/customer/otp/verify/", { body: { phone, code } }),
    );
    await setSession("customer", data.token, { expiresAt: data.expires_at, remember: true });
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

// --- Password login (screen 41) -----------------------------------------------

export async function customerPasswordLogin(
  identifier: string,
  password: string,
  remember: boolean,
): Promise<ActionResult> {
  try {
    // `remember: false` gets a 12-hour session instead of 30 days (backend C17).
    const data = await rawServerCall<{ token: string; expires_at?: string }>("customer", "/api/v1/auth/customer/login/", {
      method: "POST",
      body: JSON.stringify({ identifier, password, remember }),
    });
    await setSession("customer", data.token, { expiresAt: data.expires_at, remember });
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

// --- Email codes (sign-in) ------------------------------------------------------

/** Sign-in code by email - only sent to a verified address (backend C8). */
export async function requestEmailOtp(email: string, challengeToken?: string): Promise<ActionResult<{ resendAvailableIn: number }>> {
  try {
    const data = await rawServerCall<{ resend_available_in?: number }>("customer", "/api/v1/auth/customer/otp/request/", {
      method: "POST",
      body: JSON.stringify(withToken({ email }, challengeToken)),
    });
    return { ok: true, data: { resendAvailableIn: data?.resend_available_in ?? 0 } };
  } catch (error) {
    return fail(error);
  }
}

export async function verifyEmailOtp(email: string, code: string): Promise<ActionResult> {
  try {
    const data = await rawServerCall<{ token: string; expires_at?: string }>("customer", "/api/v1/auth/customer/otp/verify/", {
      method: "POST",
      body: JSON.stringify({ email, code }),
    });
    await setSession("customer", data.token, { expiresAt: data.expires_at, remember: true });
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

// --- Forgot password (screens 42–43) -----------------------------------------

export type ResetChannel = "sms" | "email";

/**
 * Where a reset code can go, masked - "024 ••• 7788", "a•••@gmail.com". The
 * email is only offered when it's verified (backend C8/C9).
 */
export async function getResetOptions(phone: string): Promise<ActionResult<{ sms: string | null; email: string | null }>> {
  try {
    const data = await rawServerCall<{ sms?: string | null; email?: string | null }>("customer", "/api/v1/auth/customer/password-reset/options/", {
      method: "POST",
      body: JSON.stringify({ phone }),
    });
    return { ok: true, data: { sms: data?.sms ?? null, email: data?.email ?? null } };
  } catch (error) {
    return fail(error);
  }
}

export async function requestCustomerReset(
  phone: string,
  channel: ResetChannel = "sms",
  challengeToken?: string,
): Promise<ActionResult<{ resendAvailableIn: number; maskedEmail: string | null }>> {
  try {
    const data = await rawServerCall<{ resend_available_in?: number; masked_email?: string | null }>(
      "customer",
      "/api/v1/auth/customer/password-reset/",
      { method: "POST", body: JSON.stringify(withToken({ phone, channel }, challengeToken)) },
    );
    return { ok: true, data: { resendAvailableIn: data?.resend_available_in ?? 0, maskedEmail: data?.masked_email ?? null } };
  } catch (error) {
    return fail(error);
  }
}

/**
 * Check the reset code on its own step (gap C1: POST password-reset/verify/ →
 * reset_token). While that endpoint isn't deployed (404/405) this reports
 * `resetToken: null`, and the code is checked when the new password is saved.
 */
export async function verifyCustomerResetCode(
  phone: string,
  code: string,
): Promise<ActionResult<{ resetToken: string | null }>> {
  try {
    const data = await rawServerCall<{ reset_token?: string }>("customer", "/api/v1/auth/customer/password-reset/verify/", {
      method: "POST",
      body: JSON.stringify({ phone, code }),
    });
    return { ok: true, data: { resetToken: data?.reset_token ?? null } };
  } catch (error) {
    const api = toApiError(error);
    if (api.status === 404 || api.status === 405) return { ok: true, data: { resetToken: null } };
    return fail(error);
  }
}

/** A device the reset signed out (backend C14). */
export interface RevokedSession {
  id?: string;
  device?: string | null;
  location?: string | null;
  last_active_at?: string | null;
}

interface ResetConfirmData {
  token: string;
  expires_at?: string;
  sessions_revoked?: number;
  revoked_sessions?: RevokedSession[];
}

/**
 * Confirm the reset with the token from `verifyCustomerResetCode`, or with the
 * code itself while that step isn't live. The backend auto-logs-in and says
 * how many other sessions it signed out.
 */
export async function confirmCustomerReset(input: {
  phone: string;
  code: string;
  resetToken: string | null;
  newPassword: string;
}): Promise<ActionResult<{ sessionsRevoked: number; revokedSessions: RevokedSession[] }>> {
  try {
    const data: ResetConfirmData = input.resetToken
      ? await rawServerCall<ResetConfirmData>(
          "customer",
          "/api/v1/auth/customer/password-reset/confirm/",
          { method: "POST", body: JSON.stringify({ reset_token: input.resetToken, new_password: input.newPassword }) },
        )
      : await unwrap(
          authApi().POST("/api/v1/auth/customer/password-reset/confirm/", {
            body: { phone: input.phone, code: input.code, new_password: input.newPassword },
          }),
        );
    await setSession("customer", data.token, { expiresAt: data.expires_at, remember: true });
    return { ok: true, data: { sessionsRevoked: data.sessions_revoked ?? 0, revokedSessions: data.revoked_sessions ?? [] } };
  } catch (error) {
    return fail(error);
  }
}

// --- Google (backend C11) ------------------------------------------------------

export type GoogleResult =
  | { kind: "signed_in" }
  | { kind: "needs_phone"; ticket: string; fullName: string; email: string };

/**
 * Exchange Google's ID token. A linked account signs straight in; otherwise
 * the backend returns a ticket and the buyer must verify a phone first - 
 * Google never creates or opens an account on its own.
 */
export async function googleSignIn(idToken: string): Promise<ActionResult<GoogleResult>> {
  try {
    const data = await rawServerCall<{ token?: string; expires_at?: string; status?: string; google_ticket?: string; full_name?: string; email?: string }>(
      "customer",
      "/api/v1/auth/customer/google/",
      { method: "POST", body: JSON.stringify({ id_token: idToken }) },
    );
    if (data.token) {
      await setSession("customer", data.token, { expiresAt: data.expires_at, remember: true });
      return { ok: true, data: { kind: "signed_in" } };
    }
    if (data.status === "needs_phone" && data.google_ticket) {
      return { ok: true, data: { kind: "needs_phone", ticket: data.google_ticket, fullName: data.full_name ?? "", email: data.email ?? "" } };
    }
    return { ok: false, error: { code: "unexpected_response", detail: "Google sign-in didn’t finish. Try again, or continue with your phone." } };
  } catch (error) {
    return fail(error);
  }
}

/** Which account the number belongs to - decides the copy and whether terms are needed. */
export type GoogleAccountKind = "existing" | "new";

/**
 * Step 2 of 3: text a code to the number for this Google ticket.
 * POST google/send-code/ → which account the number belongs to.
 */
export async function googleSendPhoneCode(
  ticket: string,
  phone: string,
  challengeToken?: string,
): Promise<ActionResult<{ resendAvailableIn: number; expiresIn: number | null; maskedPhone: string | null; account: GoogleAccountKind | null }>> {
  try {
    const data = await rawServerCall<{ resend_available_in?: number; expires_in?: number; masked_phone?: string; account?: string }>(
      "customer",
      "/api/v1/auth/customer/google/send-code/",
      { method: "POST", body: JSON.stringify(withToken({ google_ticket: ticket, phone }, challengeToken)) },
    );
    const account = data?.account === "existing" || data?.account === "new" ? data.account : null;
    return {
      ok: true,
      data: {
        resendAvailableIn: data?.resend_available_in ?? 0,
        expiresIn: typeof data?.expires_in === "number" ? data.expires_in : null,
        maskedPhone: data?.masked_phone ?? null,
        account,
      },
    };
  } catch (error) {
    return fail(error);
  }
}

/**
 * Step 3 of 3: the code from the SMS. Links Google to the account on that
 * number, or creates one - a new account needs `acceptedTerms` (backend C4).
 * Same ticket and phone as step 2.
 */
export async function googleComplete(input: {
  ticket: string;
  phone: string;
  code: string;
  acceptedTerms: boolean;
  marketingWhatsappOptIn: boolean;
}): Promise<ActionResult<{ created: boolean }>> {
  try {
    const data = await rawServerCall<{ token: string; expires_at?: string; created?: boolean }>("customer", "/api/v1/auth/customer/google/complete/", {
      method: "POST",
      body: JSON.stringify({
        google_ticket: input.ticket,
        phone: input.phone,
        code: input.code,
        accepted_terms: input.acceptedTerms,
        marketing_whatsapp_opt_in: input.marketingWhatsappOptIn,
        remember: true,
      }),
    });
    await setSession("customer", data.token, { expiresAt: data.expires_at, remember: true });
    return { ok: true, data: { created: data.created === true } };
  } catch (error) {
    return fail(error);
  }
}

// --- Email confirmation link ----------------------------------------------------

/**
 * Confirm an email from the link (`/verify-email?token=`). Public - the link
 * may be opened on another device, signed out. The token is passed through
 * exactly as it came (it contains `:`). Idempotent while the link is valid.
 */
export async function confirmEmail(token: string): Promise<ActionResult<{ email: string | null }>> {
  try {
    const data = await rawServerCall<{ detail?: string; email?: string }>("customer", "/api/v1/auth/customer/email/verify/", {
      method: "POST",
      body: JSON.stringify({ token }),
    });
    return { ok: true, data: { email: data?.email ?? null } };
  } catch (error) {
    return fail(error);
  }
}

/** Send a fresh confirmation link to the signed-in buyer's email. */
export async function sendEmailVerification(): Promise<ActionResult<{ alreadyConfirmed: boolean }>> {
  try {
    const data = await rawServerCall<{ detail?: string }>("customer", "/api/v1/auth/customer/email/send-verification/", {
      method: "POST",
      body: JSON.stringify({}),
    });
    return { ok: true, data: { alreadyConfirmed: /already confirmed/i.test(data?.detail ?? "") } };
  } catch (error) {
    return fail(error);
  }
}

// --- Sessions (Password updated screen) --------------------------------------

export async function revokeCustomerSession(sessionId: string): Promise<ActionResult> {
  try {
    const api = await serverApi("customer");
    await unwrap(api.DELETE("/api/v1/auth/customer/sessions/{session_id}/", { params: { path: { session_id: sessionId } } }));
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

/** "Sign out everywhere": end every other session, then this one. */
export async function signOutEverywhere(): Promise<ActionResult> {
  try {
    const api = await serverApi("customer");
    await unwrap(api.POST("/api/v1/auth/customer/sessions/revoke-others/", {}));
  } catch (error) {
    // Don't leave this device signed in if the others couldn't be ended - say so instead.
    return fail(error);
  }
  return customerLogout();
}

// --- Logout -------------------------------------------------------------------

export async function customerLogout(): Promise<ActionResult> {
  try {
    // Best-effort server revoke; the cookie is cleared either way.
    await (await serverApi("customer")).POST("/api/v1/auth/customer/logout/", {});
  } catch {
    // ignore - clearing the cookie below is what actually signs the user out
  }
  await clearSession("customer");
  return { ok: true, data: undefined };
}
