# API gaps — Customer sign-in, sign-up & password reset

Cross-reference of the 15 customer auth designs (desktop + mobile) against
*Backend API Documentation · v2* and the generated OpenAPI schema.

Priority key: **P1** = a designed control can't work, or a security / legal
problem · **P2** = a designed feature is missing but the flow still works ·
**P3** = polish.

**Summary.** The core phone-first flows work today: phone → code → signed
in, sign-up, password sign-in and reset. Five things need backend work before
these screens should ship to buyers:

1. Reset verifies the code only when the new password is saved (C1).
2. Customer password sign-in has no documented per-account lockout (C2).
3. There's no defence against SMS-pumping fraud beyond per-IP rate limits (C3).
4. Terms acceptance and marketing consent aren't recorded at sign-up (C4).
5. The password rules in the design don't match the backend (C5).

Everything else — Google, email codes, voice codes, the hero stats — is
additive, and the frontend hides those controls until each one is live.

---

## Screen coverage

| Design | Endpoints | Today |
|---|---|---|
| Sign in or create an account (phone-first, mobile + desktop) | `customer/start/` | ✅ Works. Hero stats need C6; Google needs C11 |
| Enter the code — sign in | `customer/otp/verify/` | ✅ Works |
| Verify your number — enter / entered | `customer/verify-phone/`, `…/resend/` | ✅ Works. "Call me instead" needs C10 |
| That code didn't work | `invalid_code` + `attempts_remaining` | ✅ Works. "Get help signing in" needs C7 |
| Too many attempts | `429 code_locked` + `retry_after` | ✅ Works. "Chat with support" needs C7 |
| Sign in — password (mobile + desktop) | `customer/login/` | ⚠️ "3 attempts left" needs C2. Email code needs C8 |
| Create account (mobile + desktop) | `customer/signup/` | ⚠️ Terms / WhatsApp consent not stored (C4). Google needs C11 |
| Forgot password — identify | `customer/password-reset/` | ⚠️ SMS only; "By email" needs C8 and C9 |
| Forgot password — enter code | *(no endpoint)* | ❌ Needs C1 to check the code on this step |
| Set new password | `customer/password-reset/confirm/` | ⚠️ Rules conflict (C5) |
| Password updated (mobile + desktop) | reset response, `customer/sessions/` | ⚠️ Orders card needs C12; "signed out just now" list needs C14 |

---

## P1

### C1 — Verify the reset code before asking for a new password

The design puts the code on its own step ("Enter the code → Continue"), then
asks for the new password. Today `password-reset/confirm/` takes
`{phone, code, new_password}` in one call, so a wrong or expired code is only
reported **after** the buyer has chosen and confirmed a new password.

- [ ] `POST auth/customer/password-reset/verify/` `{phone, code}` →
      `{reset_token, expires_in}`.
  - The token is single-use, valid for 10 minutes, and bound to the customer.
  - Wrong-code attempts count against the same OTP budget (5 tries, then
    `429 code_locked` for 15 minutes) with the same error codes.
- [ ] `password-reset/confirm/` also accepts `{reset_token, new_password}`.
      Keep the old body working until the frontend switches over.
- **Until then:** the frontend keeps the code in memory and sends it with the
  new password. A wrong code sends the buyer back to the code step with the
  message — it works, but costs a retype.

### C2 — Per-account lockout on customer password sign-in

The design shows "That password doesn't match this number. 3 attempts left."
The docs define a lockout (5 tries → 15 minutes) for **staff** login only.
Customer login is limited by the per-IP `login` throttle (10/min). That
doesn't stop a guessing attack spread across many IPs, which is cheap against
phone numbers because numbers are easy to enumerate.

- [ ] Count failures per account. Return `400 invalid_credentials` with
      `attempts_remaining`. After 5 failures, return `429 account_locked` with
      `retry_after` and `locked_until` for 15 minutes — the same shape staff
      login uses.
- [ ] **The lock must not block code sign-in.** Otherwise anyone who knows a
      buyer's number can lock them out of their account on purpose. "Send me
      a code instead" stays available, and a successful code sign-in clears
      the counter.
- If this already exists, confirm it and document it; the schema already
  allows `attempts_remaining` on this endpoint.

### C3 — SMS-pumping protection on every code-sending endpoint

`start`, `otp/request`, `verify-phone/resend`, `password-reset` (and voice,
C10) send paid SMS to any number submitted. The only limits today are per IP
(`otp` 6/min, `reset` 6/hour) plus a 60-second per-number cooldown. SMS
pumping — bots triggering texts to premium or foreign numbers to earn a cut
of the fees — gets around per-IP limits with rotating IPs and can run up a
large bill overnight.

- [ ] **Country allowlist.** Only send to `+233` unless another country is
      enabled in settings. Return `400 unsupported_country` otherwise.
- [ ] **Per-number caps.** For example, 5 codes per hour and 10 per day,
      summed across all these endpoints → `429 otp_limit` with `retry_after`.
- [ ] **Global and per-IP ceilings** with an alert when crossed, e.g. a daily
      SMS spend ceiling.
- [ ] **Optional challenge.** Past a threshold, respond with
      `428 challenge_required` so the frontend can show a CAPTCHA (Cloudflare
      Turnstile is free and privacy-friendly) and retry with
      `challenge_token`. The frontend will support this as soon as the code
      exists.

### C4 — Record consent at sign-up

The sign-up form has "I accept the group-buy terms and the refund policy"
(required) and "Send me WhatsApp alerts about new group buys" (optional).
`CustomerSignupRequest` has no field for either, so nothing records that the
buyer agreed to the terms, or that they opted in to marketing.

- [ ] `accepted_terms: true` — required; reject the sign-up without it. Store
      the terms version, timestamp and IP address with the account.
- [ ] `marketing_whatsapp_opt_in: boolean` (default false). Store it with a
      timestamp, and make it changeable later. The marketing send limits
      (`max_marketing_per_week`, `opt_out_policy`) should read it.
- Ghana's Data Protection Act expects consent to direct marketing to be
  recorded. Please check the exact requirement with whoever handles legal;
  the frontend will send both fields either way.

### C5 — One password policy

- **The design:** at least **8** characters, a number, **and** a capital.
- **The backend:** at least **10** characters for customers (`new_password`
  `minLength: 10`), plus Django's validators.
- **The frontend today:** 10 characters and a number required; a capital
  recommended.

If the design's rules go out as they are, a buyer who follows them exactly
could still have their password rejected.

- [ ] Decide the rule. **Recommendation: keep 10 characters**, which is
      stronger. The design copy then changes, not the backend.
- [ ] Confirm whether a number is actually **required**. Django's
      `NumericPasswordValidator` only rejects passwords that are *all*
      digits; it doesn't require one.
- [ ] Optional: `GET auth/customer/password-policy/` →
      `{min_length, require_number, require_capital}`, so the checklist and
      the backend can't drift apart again.

---

## P2

### C6 — Public stats for the hero tiles

The sign-in and sign-up heroes show "24 live campaigns · 78% hit their target
· ₵1.3m saved by buyers". Nothing public provides these figures
(`campaigns/summary/` is staff-only).

- [ ] `GET shop/stats/` (public, cached ~10 minutes) →
      `{live_campaigns, target_hit_rate, saved_by_buyers_ghs, as_of}`:
  - `live_campaigns`: status `live` or `closing`.
  - `target_hit_rate`: campaigns that reached their minimum order ÷ (reached
    + failed), over the last 12 months. Leave out campaigns cancelled by
    staff.
  - `saved_by_buyers_ghs`: sum over paid, non-refunded orders of
    (`local_retail_ref` − `unit_price_locked`) × quantity, counting only
    products that have a `local_retail_ref`, and never below zero per order.
- A public savings claim should be one you can defend if asked, so please
  keep this definition and link it from the terms.
- **Until then:** the frontend hides the tiles. No placeholder numbers.

### C7 — Public config: support contacts and policy values

"Get help signing in" and "Chat with support" are shown to people who are
**not signed in**, but the support endpoints need a customer token. The hero
copy "refunded in full within 5 working days" also belongs to a setting
(`refund.sla_working_days`) rather than hard-coded text.

- [ ] `GET shop/config/` (public, cached) →
      `{support: {whatsapp, phone, email, hours}, refund_sla_working_days,
      terms_version, terms_url, otp_ttl_seconds, features: {google,
      email_code, voice_code}}`.
- `features` lets the frontend show Google, email codes and voice codes only
  when each is actually live, with no frontend release needed.
- **Until then:** support links come from `NEXT_PUBLIC_SUPPORT_WHATSAPP`, and
  the extra channels stay hidden.

### C8 — Email as a code channel (sign-in and reset)

The designs use email in three places:

- the Email tab on sign-in, with "Email me a one-time code";
- "By email" on Forgot password;
- "Send to my email instead" on the reset code screen.

Codes only go by SMS today.

- [ ] `otp/request/` and `otp/verify/` accept `{email}` as an alternative to
      `{phone}`.
- [ ] `password-reset/` accepts `{phone, channel: "sms" | "email"}`. Email goes
      to the address on the account. The response includes `masked_email`.
- [ ] **Only for verified emails.** Emails are optional at sign-up and never
      verified today. Sending sign-in or reset codes to an unverified address
      would hand the account to whoever owns that inbox if a buyer mistyped
      it. So add `email_verified` (a link sent at sign-up and on change), and
      offer email codes only when it's true.

### C9 — Showing the masked email before reset (decision needed)

"Reset your password" shows both "By SMS 024 ••• 7788" and "By email
a•••@gmail.com" before anything is sent, so the screen must look up the
account's masked email from a phone number.

- [ ] `POST password-reset/options/` `{phone}` →
      `{sms: "024 ••• 7788", email: "a•••@gmail.com" | null}`, under the
      `reset` throttle.
- **Privacy trade-off.** `start` already reveals whether a number has an
  account (documented as deliberate), so the extra leak is the email's first
  letter and domain. That's acceptable in my view, but it's your call. The
  alternative is to show "By email" without the address until after the code
  is sent.

### C10 — "Call me instead" (voice code)

- [ ] Resend endpoints accept `channel: "voice"`. Offer it only after at least
      one SMS, and count it against the C3 caps, because voice calls cost
      more than SMS.

### C11 — Continue with Google (without skipping phone verification)

There is no Google endpoint. The phone number is both the login and the
refund destination, so Google must never create or open an account without a
verified phone.

- [ ] `POST auth/customer/google/` `{id_token}` (from Google Identity
      Services). The server checks the token's signature, that it was issued
      for your Google client ID, and that Google has verified the email.
  - **Google account already linked** → `{token, expires_at}`.
  - **Otherwise** → `{status: "needs_phone", google_ticket, full_name,
    email}`. The buyer enters a phone, gets a code, then calls
    `POST auth/customer/google/complete/` `{google_ticket, phone, code}`,
    which either links the Google account to the existing buyer for that
    number or creates a new one with the name and email from Google.
- [ ] **Never link automatically on matching email.** Our customer emails
      aren't verified (C8), so matching on email would let someone take over
      an account by registering its email on a Google account.
- **Until then:** the Google buttons are hidden (the `features.google` flag).

### C12 — "Nothing changed about your orders" summary

The mobile "Password updated" screen shows open commitments, funds held and
refunds pending. The frontend could only work these out by paging through
every order and refund.

- [ ] `GET shop/me/summary/` →
      `{open_commitments, funds_held_ghs, refund_pending_ghs}`.
- **Until then:** the card is left out.

---

## P3

- **C13 — Code lifetime.** Code-sending responses should include
  `expires_in`, for "The code expires in 10 minutes". The frontend uses 10
  minutes until then.
- **C14 — Signed-out devices.** `password-reset/confirm/` should also return
  `changed_at` and `revoked_sessions: [{device, location, last_active_at}]`,
  for the "Chrome · Windows — signed out just now" rows. `customer/sessions/`
  only lists active sessions.
- **C15 — One-tap code autofill (Android).** End the code SMS with a line in
  the form `@<site host> #<code>`, e.g. `@shop.ekatostore.co #418206`. Chrome
  on Android then offers to fill the code from the SMS. The host must match
  the site per environment. iOS already autofills from the SMS without this.
- **C16 — Email already in use.** What does sign-up do with an email that
  belongs to another account? Please return `409 email_exists`, or document
  that it's ignored.
- **C17 — "Keep me signed in" unticked.** Today this only makes the cookie
  last until the browser closes; the token itself still lives 30 days.
  Optional: accept `remember: false` on sign-in and issue a shorter token.

---

## Design notes (frontend will handle, no backend needed)

- **Password updated (desktop)** shows the other device still active with
  "Sign out". A reset signs out every other session, so the mobile version
  ("signed out just now") is the accurate one. Both will follow mobile, and
  "Remove" on an already signed-out device is dropped — there's nothing left
  to remove.
- **Password rules copy** follows whatever C5 decides.
- **"Wrong or expired code":** the backend already tells these apart
  (`invalid_code` vs `code_expired`). The screen will say which, and offer a
  new code when it expired.
- **Sign-in secondary button:** on the Phone tab it's "Send me a code
  instead"; on the Email tab, "Email me a one-time code" (once C8 exists).
- **Mobile and desktop differ** only where the frontend can reconcile them:
  "Browse without an account", the WhatsApp opt-in and "Continue with Google"
  will appear on both sizes where relevant.
- **"hit their target" / "reach their target"** — one wording will be used.
