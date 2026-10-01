# Phase 1 (part 1 of 2) — Customer authentication

The six customer auth screens, built on the Phase 0 primitives and API layer.
Staff (screens 01–04, session-expired, no-access) is the next drop.

Verified: every file parses; `types.ts` and `redirect.ts` type-check under
`strict` + `noUncheckedIndexedAccess`. The React/Next files need the installed
project + generated schema to type-check — step 2 below is that check.

## Screens

| Route | Screen | What it does |
|---|---|---|
| `/login` | 40 | Phone-first entry. One number field → `POST /auth/customer/start/` routes to login / verify / signup. |
| `/login/password` | 41 | Password sign-in (phone or email + password), "keep me signed in". |
| `/signup` | 38 | Create account. Phone is identity; password optional; referral optional; terms required. |
| `/verify` | 39 | 6-digit code. Serves both the signup code and the passwordless login code (`?mode=`). Auto-logs-in. |
| `/forgot-password` | 42–43 | Request code → set new password → auto-logged-in, with the "N other devices signed out" count. |

All five live in the `app/(auth)/` route group with one shared card layout and
no shop chrome.

## Files

```
src/features/auth/
├─ actions.ts              "use server" — the only caller of the session-minting
│                          endpoints; sets the httpOnly cookie server-side
├─ types.ts                ActionResult / ActionError (serializable across RSC)
├─ redirect.ts            safeNext() — same-origin-only post-login redirect
└─ components/
   ├─ auth-shell.tsx       brand + title + form frame (server-safe)
   ├─ auth-form-error.tsx  form-level banner; live lock/cooldown countdown
   ├─ phone-entry-form.tsx      (40)
   ├─ password-login-form.tsx   (41)
   ├─ signup-form.tsx           (38)
   ├─ verify-form.tsx           (39)
   └─ reset-flow.tsx            (42–43)
src/app/(auth)/
├─ layout.tsx  login/page.tsx  login/password/page.tsx
├─ signup/page.tsx  verify/page.tsx  forgot-password/page.tsx
```

## How it hangs together

**No token ever reaches the browser.** Every form is a client component that
calls a Server Action; the action hits Django, and on success `setSession`
writes the `eka_c` cookie server-side. The form only ever gets back a plain
`ActionResult` — data for the next step, or an error to render. Navigation is
the client's (`router.replace(next)`), so multi-step flows (start → verify,
request → confirm → done) stay coherent without redirect-throws.

**`expires_at` drives the cookie.** Verify, OTP-login, password-login and
reset-confirm all pass the token's `expires_at` into `setSession`, so the
cookie is sized to the real (sliding) token from the patch — never a guessed 30
days. Password login is the only screen with a "keep me signed in" box; the
auto-login flows (verify, reset) persist by default, since the buyer just
proved the number.

**Errors are one shape.** Actions convert `ApiError` to a serializable
`ActionError`. Field errors (`{field: [msg]}`) render under their field via
`fieldError()`; domain errors (`invalid_code`, `account_locked`, `otp_cooldown`,
…) render in `AuthFormError`, which turns `retry_after` / `locked_until` into a
live "Try again in 4:59" and appends "N attempts left".

**Phone-first reveals existence — by design.** `/auth/customer/start/` tells us
login vs verify vs signup, which necessarily discloses whether a number is
registered. That's the documented trade for skipping the "log in or sign up?"
guess; the backend owns it.

## Verify (once installed)

```bash
bun run typecheck && bun run lint && bun dev
```

1. `/signup` → create with a new number → lands on `/verify?mode=signup`. Code
   from the runserver console verifies and drops you in.
2. `/login` with that number → `action:"login"` → `/verify?mode=login` → code
   signs you in. With an unknown number → `/signup`.
3. Wrong code shows attempts remaining; 5 wrong → `code_locked` with a live
   countdown. Resend is disabled until `resend_available_in` elapses.
4. `/forgot-password` → code + new password → "signed out N other devices" →
   Continue. Confirm `eka_c` is set HttpOnly and `document.cookie` can't read it.
5. Hit `/orders` signed-out → bounced to `/login?next=%2Forders` → after sign-in
   you land back on `/orders` (and `next` is rejected if it isn't same-origin).

## Deferred / hidden (unchanged from the plan)

- Email-based OTP and reset — phone-only for launch; no email paths shown.
- Google sign-in and "call me instead" — hidden.
- Password login is a secondary path; phone-first is the default entry.

## Next

Phase 1 part 2 — staff: `/ops/login` (+ 2FA), `/ops/forgot-password`,
`/ops/reset`, `/ops/invite/[token]`, `/ops/session-expired`, `/ops/no-access`,
plus the `staff/me` bootstrap that gates the console by permission.
