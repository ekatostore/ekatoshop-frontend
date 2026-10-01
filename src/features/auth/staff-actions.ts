"use server";

import { toApiError } from "@/lib/api/errors";
import { rawServerCall } from "@/lib/api/raw-server";
import { authApi, serverApi, unwrap } from "@/lib/api/server";
import { clearSession, setSession } from "@/lib/auth/session";

import type { ActionError, ActionResult, StaffLoginResult } from "./types";

/**
 * Staff auth actions. Same posture as the customer actions: the only caller of
 * the session-minting staff endpoints, token set into the `eka_s` cookie
 * server-side, never handed to the browser. Staff cookies always persist - the
 * 8h idle window is the real control, so there's no "keep me signed in" here.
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
    },
  };
}

// --- Login (screen 01) + 2FA (screen 02) -------------------------------------

/**
 * Step 1. Either signs the person straight in (no 2FA → cookie set here) or
 * hands back the 2FA challenge for step 2. `masked_phone` tells screen 02 where
 * the code went.
 */
export async function staffLogin(
  email: string,
  password: string,
): Promise<ActionResult<StaffLoginResult>> {
  try {
    const data = await unwrap(
      authApi().POST("/api/v1/auth/staff/login/", { body: { email, password } }),
    );

    if (data.token) {
      await setSession("staff", data.token, { expiresAt: data.expires_at });
      return { ok: true, data: { twofaRequired: false } };
    }

    return {
      ok: true,
      data: {
        twofaRequired: true,
        preAuthToken: data.pre_auth_token,
        maskedPhone: data.masked_phone,
        resendAvailableIn: data.resend_available_in ?? 0,
      },
    };
  } catch (error) {
    return fail(error);
  }
}

/** Step 2. Accepts a 6-digit SMS code or a backup code; both set the session. */
export async function staffTwoFactor(
  preAuthToken: string,
  code: string,
): Promise<ActionResult> {
  try {
    const data = await unwrap(
      authApi().POST("/api/v1/auth/staff/login/2fa/", {
        body: { pre_auth_token: preAuthToken, code },
      }),
    );
    await setSession("staff", data.token, { expiresAt: data.expires_at });
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

export async function resendStaff2fa(
  preAuthToken: string,
): Promise<ActionResult<{ resendAvailableIn: number; maskedPhone?: string }>> {
  try {
    const data = await unwrap(
      authApi().POST("/api/v1/auth/staff/login/2fa/resend/", {
        body: { pre_auth_token: preAuthToken },
      }),
    );
    return {
      ok: true,
      data: { resendAvailableIn: data.resend_available_in ?? 0, maskedPhone: data.masked_phone },
    };
  } catch (error) {
    return fail(error);
  }
}

// --- Password reset (screen 03) ----------------------------------------------

/** Request a reset link by email. Response is deliberately the same whether or
 *  not the email exists - no account enumeration. */
export async function requestStaffReset(email: string): Promise<ActionResult> {
  try {
    await unwrap(
      authApi().POST("/api/v1/auth/staff/password-reset/", { body: { email } }),
    );
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

/**
 * Confirm with the emailed token. Unlike the customer reset this does NOT
 * auto-log-in - it signs the account out everywhere and the person signs in
 * fresh, since the reset link is often opened on a different device.
 */
export async function confirmStaffReset(
  token: string,
  newPassword: string,
): Promise<ActionResult> {
  try {
    await unwrap(
      authApi().POST("/api/v1/auth/staff/password-reset/confirm/", {
        body: { token, new_password: newPassword },
      }),
    );
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

// --- Confirm a changed email ---------------------------------------------------

/**
 * Confirm a staff email change with the emailed token (works signed out - the
 * link is often opened on another device). Returns the new sign-in email.
 */
export async function confirmStaffEmail(token: string): Promise<ActionResult<{ email: string }>> {
  try {
    const data = await rawServerCall<{ email: string }>("staff", "/api/v1/ops/me/email/confirm/", {
      method: "POST",
      body: JSON.stringify({ token }),
    });
    return { ok: true, data: { email: data.email } };
  } catch (error) {
    return fail(error);
  }
}

// --- Invite accept (screen 04) -----------------------------------------------

export interface InviteAcceptInput {
  token: string;
  full_name: string;
  password: string;
  phone_2fa?: string;
}

/** Accept an invite, set the password (and optional 2FA number), sign in. */
export async function acceptStaffInvite(input: InviteAcceptInput): Promise<ActionResult> {
  try {
    const data = await unwrap(
      authApi().POST("/api/v1/auth/staff/invite/accept/", {
        body: {
          token: input.token,
          full_name: input.full_name,
          password: input.password,
          ...(input.phone_2fa ? { phone_2fa: input.phone_2fa } : {}),
        },
      }),
    );
    await setSession("staff", data.token, { expiresAt: data.expires_at });
    return { ok: true, data: undefined };
  } catch (error) {
    return fail(error);
  }
}

// --- Logout -------------------------------------------------------------------

export async function staffLogout(): Promise<ActionResult> {
  try {
    await (await serverApi("staff")).POST("/api/v1/auth/staff/logout/", {});
  } catch {
    // ignore - clearing the cookie is what signs the user out
  }
  await clearSession("staff");
  return { ok: true, data: undefined };
}
