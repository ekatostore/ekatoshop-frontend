/**
 * Server Actions can't return an ApiError (a class with getters won't survive
 * serialization across the RSC boundary), so they return this plain shape
 * instead. Same fields the error normaliser produces - the client switches on
 * `code` and reads the extras exactly as it would an ApiError.
 */

export interface ActionError {
  code: string;
  detail: string;
  /** DRF per-field validation, keyed by field name. */
  fieldErrors?: Record<string, string[]>;
  attemptsRemaining?: number;
  retryAfter?: number;
  resendAvailableIn?: number;
  lockedUntil?: string;
  /** Data carried by the error (e.g. 409 current_tier / quote). */
  body?: Record<string, unknown>;
}

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: ActionError };

/** What `POST /auth/customer/start/` resolves to (screen: phone-first entry). */
export type CustomerEntryAction = "login" | "verify" | "signup";

export interface CustomerEntryResult {
  action: CustomerEntryAction;
  resendAvailableIn: number;
  maskedPhone: string | null;
  /** "email" for countries we can't text (Ops -> Notifications); sentTo is then the masked email. */
  codeChannel?: "sms" | "email";
  sentTo?: string | null;
  /** Sign-up for this number needs an email (the code goes there). */
  emailRequired?: boolean;
}

/** Staff login step 1: either straight in, or a 2FA challenge. */
export interface StaffLoginResult {
  twofaRequired: boolean;
  preAuthToken?: string;
  maskedPhone?: string;
  /** Seconds before "Resend" is allowed - the login already sent the code. */
  resendAvailableIn?: number;
}

/** Read a single field's first error message, if any. */
export function fieldError(
  error: ActionError | null | undefined,
  name: string,
): string | undefined {
  return error?.fieldErrors?.[name]?.[0];
}
