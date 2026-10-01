# Cloudflare Turnstile — frontend

The backend decides when a code request needs a security check (after a few codes to one number or IP). It answers `428 challenge_required` with the public `site_key`. The app shows Cloudflare's widget, gets a token, and repeats the **same request** with `challenge_token`. A rejected or expired token comes back as `428 challenge_failed`, and the app asks again with a fresh token.

## What's wired

- `src/features/auth/turnstile/`
  - `core.ts` — `runWithChallenge()`: the retry logic (pure, unit-tested in `core.test.ts`).
  - `load-script.ts` — loads `challenges.cloudflare.com/turnstile/v0/api.js?render=explicit` once, only when a check is needed.
  - `challenge-provider.tsx` — `ChallengeProvider` (mounted in `app/layout.tsx`) and `useChallenge()`. The check opens in the app's `Dialog` (a sheet on phones). It's invisible unless Cloudflare needs a tap (`appearance: "interaction-only"`).
- **Server actions accept an optional `challengeToken`** and send it as `challenge_token`: `startCustomerAuth`, `customerSignup`, `resendVerification`, `requestCustomerOtp`, `requestEmailOtp`, `requestCustomerReset`, `googleSendPhoneCode` and `startPhoneChange`.
- **Error bodies:** `fail()` in `features/auth/actions.ts` now passes the error `body` through, so the `site_key` from a 428 reaches the browser.
- **Screens wrapped with `withChallenge`:** phone entry, sign-up, verify (resend), password login (send me a code, SMS or email), forgot password, Google phone confirmation, and Account → change phone.
- **Code-checking endpoints aren't wrapped;** the backend never challenges them.

## Setup

- `.env`: `NEXT_PUBLIC_TURNSTILE_SITE_KEY=<site key>`. It's optional, because the backend sends the key with every challenge. Locally, use the always-pass test key `1x00000000000000000000AA`.
- **Content-Security-Policy:** there isn't one today. If you add one, allow `https://challenges.cloudflare.com` in `script-src` and `frame-src`.

## Testing it

1. **Always challenge:** set the backend setting `notifications.otp_challenge_mode` to `always` (with the backend's test secret `1x0000000000000000000000000000000AA`). Every code request then opens the check.
2. **Rejected token:** Cloudflare's "always fails" test site key `2x00000000000000000000AB` shows the retry path.
3. **Unit tests:** `bun run test src/features/auth/turnstile`.

## Errors the forms may now show

| Code | When | Text |
| --- | --- | --- |
| `challenge_cancelled` | The person closed the check | "Complete the quick security check to get your code." |
| `challenge_unavailable` | No site key from the backend or env | "We couldn't load the security check. Refresh the page and try again." |
| `challenge_failed` | 3 checks rejected in a row | The backend's message |

`429 otp_limit` is a hard limit and never opens the check.
