import type { ActionError, ActionResult } from "../types";

/**
 * Cloudflare Turnstile, backend-driven. The backend decides when a code
 * request needs a check (after a few codes to one number / IP) and answers
 * 428 `challenge_required` with the public `site_key`; a bad or expired token
 * comes back as 428 `challenge_failed`. We then show the widget and repeat the
 * same request with `challenge_token`. Tokens are single-use, so every retry
 * gets a fresh one.
 */
export const CHALLENGE_CODES = ["challenge_required", "challenge_failed"] as const;

export function isChallengeError(error: ActionError | undefined): boolean {
  return !!error && (CHALLENGE_CODES as readonly string[]).includes(error.code);
}

/** Public site key: from the 428 body, else the build-time fallback. */
export function challengeSiteKey(error: ActionError, fallback?: string | null): string | null {
  const fromBody = error.body?.site_key;
  if (typeof fromBody === "string" && fromBody.length > 0) return fromBody;
  return fallback && fallback.length > 0 ? fallback : null;
}

export interface ChallengeRequest {
  siteKey: string;
  /** The previous token was rejected - say so and offer another try. */
  failed: boolean;
}

/** Resolves to a token, or null when the person closes the check. */
export type ObtainToken = (request: ChallengeRequest) => Promise<string | null>;

export const CHALLENGE_CANCELLED: ActionError = {
  code: "challenge_cancelled",
  detail: "Complete the quick security check to get your code.",
};

export const CHALLENGE_UNAVAILABLE: ActionError = {
  code: "challenge_unavailable",
  detail: "We couldn’t load the security check. Refresh the page and try again.",
};

/**
 * Run a code-sending action; if the backend asks for a check, get a token and
 * run it again with that token. Gives up after `maxAttempts` checks and
 * returns the backend's last error, so the form shows it like any other.
 */
export async function runWithChallenge<T>(
  run: (challengeToken?: string) => Promise<ActionResult<T>>,
  obtainToken: ObtainToken,
  options: { fallbackSiteKey?: string | null; maxAttempts?: number } = {},
): Promise<ActionResult<T>> {
  const maxAttempts = options.maxAttempts ?? 3;
  let result = await run();
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (result.ok || !isChallengeError(result.error)) return result;
    const siteKey = challengeSiteKey(result.error, options.fallbackSiteKey);
    if (!siteKey) return { ok: false, error: CHALLENGE_UNAVAILABLE };
    const token = await obtainToken({ siteKey, failed: result.error.code === "challenge_failed" });
    if (!token) return { ok: false, error: CHALLENGE_CANCELLED };
    result = await run(token);
  }
  return result;
}
