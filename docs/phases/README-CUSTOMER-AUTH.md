# Customer auth — design pass

The 15 customer sign-in / sign-up / reset designs, built responsive. Backend
gaps they depend on: `docs/API-GAPS-CUSTOMER-AUTH.md` (C1–C17).

## Screens

| Route | Screen(s) |
|---|---|
| `/login` | Sign in or create an account (phone first) |
| `/verify?mode=login\|signup` | Enter the code · That code didn't work · That code has expired · Too many attempts |
| `/login/password` | Sign in — Phone / Email tabs, attempts left, Send me a code instead |
| `/signup` | Create account (`?ref=` fills the referral code) |
| `/forgot-password` | Reset your password → Enter the code → Choose a new password (`?step=`) |
| `/password-updated` | Password updated (signed-in only) |
| `/google/phone` | Confirm your number after Google (links or creates the account) |
| `/verify-email?token=` | Email confirmation link — checking · confirmed · link doesn't work · couldn't check |
| `/refund-policy` | Public refund policy (linked from sign-up) |

## Layout

- **≥ 1024px:** navy hero on the left, form on white on the right.
- **Below that:** one column. Inner screens get a white "← title" bar; the
  entry screen and Password updated get a navy hero.
- **Tablets:** the column is capped at 28rem.
- **Small phones:** code boxes are fluid and fit a 320px screen, and every
  text input is 16px so iOS doesn't zoom on focus.
- **All of it** lives in `features/auth/components/auth-shell.tsx`.

## Backend features now wired (28 Sep)

| Feature | Frontend |
|---|---|
| Reset in steps (`reset_token`) | "Continue" checks the code; the token goes with the new password |
| Password lockout | "N attempts left" under the field; after 5, a banner says code sign-in still works |
| SMS protection | `unsupported_country` shows on the phone field; `otp_limit` / `sms_paused` show an amber wait banner with the countdown |
| Consent | `accepted_terms` and `marketing_whatsapp_opt_in` sent at sign-up |
| Password policy | Customer checklist comes from `shop/config/ → password_policy`; falls back to 8 / number / capital |
| Email codes | Email tab → "Email me a one-time code"; `/verify?email=` |
| Reset by email | "By SMS / By email" cards with the masked email (verified emails only); "Send to my email instead" |
| Google | Google's button (popup mode) on the entry and sign-up screens → `/google/phone` to confirm a number |
| Stats / summary | Hero tiles and the "Nothing changed about your orders" card appear from the live endpoints |
| Signed-out devices | Listed on Password updated from the reset response |
| `email_exists` | Shown on the email field |
| Keep me signed in | `remember` sent; unticked = a 12-hour session |

Still hidden, and reported `false` by `shop/config/`: **Call me instead** (needs a voice provider) and the **CAPTCHA step** (needs a Turnstile key).

### Contracts assumed — please confirm against the real schema

These follow `docs/API-GAPS-CUSTOMER-AUTH.md`. The generated schema in this
repo predates the backend work, so run `bun run api:sync` and check:

| Call | Assumed shape |
|---|---|
| `POST auth/customer/password-reset/options/` | `{phone}` → `{sms, email}` (masked; `email` null unless verified) |
| `POST auth/customer/password-reset/` | `{phone, channel: "sms"\|"email"}` → `{resend_available_in, masked_email?}` |
| `POST auth/customer/otp/request/` · `otp/verify/` | `{email}` / `{email, code}` as alternatives to `phone` |
| `POST auth/customer/login/` | also accepts `remember: boolean` |
| `POST auth/customer/password-reset/confirm/` | response adds `revoked_sessions: [{id, device, location, last_active_at}]` |
| `POST auth/customer/google/` ✅ confirmed | `{id_token}` → `{token, expires_at}` or `{status: "needs_phone", google_ticket, full_name, email}` |
| `POST auth/customer/google/send-code/` ✅ confirmed | `{google_ticket, phone}` → `{resend_available_in, expires_in, masked_phone, account: "existing"\|"new"}` |
| `POST auth/customer/google/complete/` ✅ confirmed | `{google_ticket, phone, code, accepted_terms, marketing_whatsapp_opt_in?, remember?}` → `{token, expires_at, created}`. A new account without `accepted_terms: true` → 400. Ticket lasts 15 minutes (`google_ticket_invalid` after). Conflicts: `google_conflict`, `google_linked_elsewhere`. |
| `GET shop/config/` | adds `google_client_id` and `password_policy: {min_length, require_number, require_capital}` |

Every one of these lives in `features/auth/actions.ts` (and `public-info.ts`
for config), so a correction is a one-line change.

### Email confirmation link

The backend emails `<PUBLIC_SHOP_URL>/verify-email?token=…`. The page:

- **Checks the link on load.** It posts the token unchanged to
  `POST auth/customer/email/verify/`. That endpoint is public, because the
  link may be opened signed out on another device.
- **Clears the token from the address bar** afterwards.
- **Confirmed:** shows the email. If the buyer is signed in, it refreshes
  their account data, so the email sign-in options switch on.
- **Link doesn't work** (`token_invalid`: expired after 48h, or replaced by a
  newer link):
  - signed in → "Send a new link" (`email/send-verification/`);
  - signed out → "Sign in to get a new link", which returns to
    `/verify-email?resend=1`.
- **Couldn't check** (offline, server error): offers "Try again" instead of
  calling the link bad.

**Local development:** set `PUBLIC_SHOP_URL=http://localhost:3000` in the
**backend** `.env`, or the emails you trigger locally will link to
production.

## Deliberate differences from the designs

- **Password rules:** as designed (8+ characters, a number, a capital),
  served by the backend. Staff rules are separate and unchanged.
- **Password on sign-up:** required, as designed (the old form made it
  optional).
- **Password updated:** follows the mobile design on both sizes. A reset
  signs out every other device, so the desktop version's still-active
  "Sign out" row can't happen. Signed-out devices show as one line ("Two
  other devices — signed out just now") until C14 lists them individually.
- **Continue with Google** is Google's own rendered button (outline, "Continue
  with Google"); Google's branding rules require it for this sign-in flow,
  so it can't be restyled to match the other buttons exactly.
- **The +233 box has no dropdown chevron:** Ghana only at launch, and a
  chevron that opens nothing would mislead.
- **"Browse without an account"** and **"Have a password? Sign in with it"**
  are on both sizes. Password users otherwise had no way in from the entry
  screen.
- **"Wrong or expired code"** is split: the backend tells them apart, so the
  screen says which and offers the right fix.

## Behaviour worth knowing

- **Focus moves to the heading** whenever a code screen changes state, so
  screen readers announce "That code didn't work".
- **Codes submit on the sixth digit.** On Android Chrome they fill
  themselves once the SMS ends with `@<host> #<code>` (C15).
- **Resend countdowns** come from the backend's `resend_available_in` and
  restart correctly even when it returns the same value twice (an old bug).
- **Sign-up form draft.** The name, number, email and WhatsApp choice survive
  "Change number" (sessionStorage, this tab only; never the password).
- **Sign-up consent.** `accepted_terms` and `marketing_whatsapp_opt_in` are
  sent now and stored once the serializer accepts them (C4).
- **Public stats and config fetches** time out after 2s and cache for 10
  minutes, so a slow endpoint never delays a sign-in page.

## Seeing each state

- **Wrong code:** enter any wrong 6 digits on `/verify`.
- **Locked:** enter wrong codes until attempts run out (5); the panel shows
  the time it lifts, then offers a new code.
- **Expired:** wait out the code lifetime, or enter a code after requesting
  a newer one.
- **Password attempts:** wrong passwords on `/login/password`. "N attempts
  left" appears once the backend sends `attempts_remaining` (C2).

## Tests

`bun run test`:

- `features/auth/flow.test.ts` — the error-to-state mapping, lock timing,
  reset step recovery, support links, copy, Google tickets and policy parsing.
- `lib/auth/password.test.ts` — the customer policy, and staff unchanged.
