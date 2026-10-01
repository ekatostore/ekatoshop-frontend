/**
 * One place that turns any Django response into something the UI can switch on.
 *
 * The backend returns two shapes:
 *   1. Domain errors  → { code, detail, attempts_remaining?, retry_after?,
 *                         resend_available_in?, locked_until? }
 *   2. Field errors   → { phone: ["This field is required."], ... }  (DRF validation)
 *
 * Everything in the app throws/catches `ApiError`; nothing reads raw JSON.
 */

/** Stable codes from the backend's error table. Unknown codes stay usable. */
export const API_ERROR_CODES = [
  "invalid_credentials",
  "account_locked",
  "invalid_code",
  "code_expired",
  "code_locked",
  "no_challenge",
  "otp_cooldown",
  "phone_exists",
  "invalid_phone",
  "not_found",
  "session_expired",
  "invalid_token",
  "account_inactive",
  "rate_limited",
  "permission_denied",
  "network_error",
  "unknown",
] as const;

export type KnownApiErrorCode = (typeof API_ERROR_CODES)[number];
export type ApiErrorCode = KnownApiErrorCode | (string & {});

export type FieldErrors = Record<string, string[]>;

interface ApiErrorInit {
  status: number;
  code: ApiErrorCode;
  detail: string;
  attemptsRemaining?: number;
  retryAfter?: number;
  resendAvailableIn?: number;
  lockedUntil?: string;
  fieldErrors?: FieldErrors;
  /** The parsed error body - for errors that carry data (e.g. 409 tier_changed → current_tier). */
  body?: Record<string, unknown>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly detail: string;
  /** Remaining tries before lockout - drives "3 attempts left". */
  readonly attemptsRemaining?: number;
  /** Seconds until an account/code lock lifts. */
  readonly retryAfter?: number;
  /** Seconds until a new code may be requested - drives the resend countdown. */
  readonly resendAvailableIn?: number;
  /** ISO timestamp the lock lifts - drives "Try again at 10:13". */
  readonly lockedUntil?: string;
  /** DRF per-field validation errors, for react-hook-form. */
  readonly fieldErrors?: FieldErrors;
  /** The parsed error body, for errors that carry data (409 tier_changed, quote_changed). */
  readonly body?: Record<string, unknown>;

  constructor(init: ApiErrorInit) {
    super(init.detail);
    this.name = "ApiError";
    this.status = init.status;
    this.code = init.code;
    this.detail = init.detail;
    this.attemptsRemaining = init.attemptsRemaining;
    this.retryAfter = init.retryAfter;
    this.resendAvailableIn = init.resendAvailableIn;
    this.lockedUntil = init.lockedUntil;
    this.fieldErrors = init.fieldErrors;
    this.body = init.body;
  }

  /** 401 with a session-ending code: the cookie is dead, sign the person out. */
  get isSessionEnded(): boolean {
    return (
      this.status === 401 ||
      this.code === "session_expired" ||
      this.code === "invalid_token" ||
      this.code === "account_inactive"
    );
  }

  /** 403: authenticated but the role doesn't cover it - the "No access" screen. */
  get isForbidden(): boolean {
    return this.status === 403;
  }

  /** Locked out, with a wait attached. */
  get isLocked(): boolean {
    return this.code === "account_locked" || this.code === "code_locked";
  }
}

function asNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

/**
 * DRF field errors look like { field: ["msg", ...] }. Told apart from the
 * structured shape by type, not name: a structured `code` / `detail` is a
 * string, a field error is a list - so a field literally named `code` (every
 * OTP endpoint's) is kept: { "code": ["This field is required."] }.
 */
function extractFieldErrors(body: Record<string, unknown>): FieldErrors | undefined {
  const entries = Object.entries(body).filter(
    ([, value]) => Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === "string"),
  ) as [string, string[]][];

  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

const FALLBACK_DETAIL: Record<number, string> = {
  400: "That didn't work. Check the details and try again.",
  401: "Your session has ended. Sign in again to continue.",
  403: "You don't have access to this.",
  404: "We couldn't find that.",
  409: "That conflicts with something that already exists.",
  429: "Too many attempts. Wait a moment and try again.",
  500: "Something went wrong on our side. Try again shortly.",
};

/** Build an ApiError from a status + parsed body (body may be anything). */
export function normalizeApiError(status: number, body: unknown): ApiError {
  const record =
    typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};

  const fieldErrors = extractFieldErrors(record);
  // With field errors only, lead with the first real message - not a generic line.
  const firstField = fieldErrors ? Object.values(fieldErrors)[0]?.[0] : undefined;
  const detail =
    asString(record.detail) ??
    firstField ??
    FALLBACK_DETAIL[status] ??
    "Something went wrong.";

  const code =
    asString(record.code) ??
    (fieldErrors
      ? "validation_error"
      : status === 401
        ? "session_expired"
        : status === 403
          ? "permission_denied"
          : status === 429
            ? "rate_limited"
            : "unknown");

  return new ApiError({
    status,
    code,
    detail,
    body: record,
    attemptsRemaining: asNumber(record.attempts_remaining),
    retryAfter: asNumber(record.retry_after),
    resendAvailableIn: asNumber(record.resend_available_in),
    lockedUntil: asString(record.locked_until),
    fieldErrors,
  });
}

/** For a fetch that never reached Django (offline, DNS, timeout). */
export function networkError(cause?: unknown): ApiError {
  const error = new ApiError({
    status: 0,
    code: "network_error",
    detail: "We couldn't reach the network. Check your connection and try again.",
  });
  if (cause !== undefined) error.cause = cause;
  return error;
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}

/** Turn any thrown value into an ApiError so callers never see `unknown`. */
export function toApiError(value: unknown): ApiError {
  if (isApiError(value)) return value;
  if (value instanceof Error && value.name === "AbortError") {
    return new ApiError({ status: 0, code: "aborted", detail: "Request cancelled." });
  }
  return networkError(value);
}
