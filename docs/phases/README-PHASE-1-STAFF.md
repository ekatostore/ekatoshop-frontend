# Phase 1 (part 2 of 2) — Staff authentication

The staff side of the ops console door, plus the `staff/me` bootstrap the
console will gate on. With part 1 (customer, zip 07) this completes Phase 1.

Verified: every file parses; `permissions.ts` type-checks under `strict` +
`noUncheckedIndexedAccess`. The React/Next files need the installed project +
generated schema to type-check — the verify steps below cover that.

## Screens

| Route | Screen | What it does |
|---|---|---|
| `/ops/login` | 01 + 02 | Email + password, then a 2FA sub-step in the same card (SMS code **or** a backup code). |
| `/ops/forgot-password` | 03a | Request a reset link by email. Enumeration-safe confirmation. |
| `/ops/reset` | 03b | Set a new password from the emailed `?token=`. Signs out everywhere, no auto-login. |
| `/ops/invite/[token]` | 04 | Server-fetched invite preview (email · role · inviter · expiry), then name + password + optional 2FA → signed in. |
| `/ops/session-expired` | — | Where a 401 `session_expired` lands. Public; carries `next` back to sign-in. |
| `/ops/no-access` | — | The 403 screen. Protected — you must be signed in to be told you lack access. |

The first five sit in `app/ops/(auth)/` with one shared card layout; the whole
`/ops` tree is `noindex` via the Phase 0 route gate. `no-access` sits **outside**
that group on purpose (see below).

## Files

```
src/features/auth/
├─ staff-actions.ts        "use server" — login/2fa/resend, reset req+confirm,
│                          invite accept, logout
├─ permissions.ts          StaffMe + can() / canMoveMoney() / visibleAreas() (client-safe)
├─ staff-session.ts        server-only — getStaffMe, requireStaffMe, getInvitePreview
└─ components/
   ├─ ops-auth-shell.tsx        ops-branded frame
   ├─ staff-login-form.tsx      (01 + 02)
   ├─ staff-reset-request-form.tsx  (03a)
   ├─ staff-reset-confirm-form.tsx  (03b)
   └─ invite-accept-form.tsx        (04)
src/app/ops/(auth)/
├─ layout.tsx  login/page.tsx  forgot-password/page.tsx  reset/page.tsx
├─ invite/[token]/page.tsx  session-expired/page.tsx
src/app/ops/
└─ no-access/page.tsx
```

Reuses from part 1: `types.ts` (incl. `StaffLoginResult`, which part 1 already
defined), `redirect.ts` (`safeNext(next, "staff")` → `/ops`), and
`auth-form-error.tsx`. This drop is additive — nothing from 07 is overwritten.

## How the staff bits differ from the customer side

**Two-step login in one card.** Credentials → if `twofa_required`, the same
component swaps to the code step, carrying `pre_auth_token`. The code field is a
6-digit OTP by default with a "use a backup code instead" toggle to a text
input, because `StaffTwoFactor.code` accepts a longer backup code too.

**No auto-login on reset.** Staff reset-confirm returns `{detail}` and signs the
account out everywhere; the person then signs in fresh. (The customer reset
auto-logs-in because it's always same-device; a staff reset link is often opened
elsewhere.) That's why part 1's reset ends on a "Continue" and this one ends on
"Go to sign in".

**No "keep me signed in."** Staff cookies always persist; the 8h idle window is
the control, and a session cookie would sign staff out on browser-close *before*
their token died. Same reasoning as the Phase 0 patch.

**One caveat on the 2FA resend timer.** `POST /auth/staff/login/` carries
`masked_phone` but no cooldown, so on entering the 2FA step the resend is
available immediately (the code was just sent as part of step 1). The real
cooldown from `resend_available_in` applies once they use resend. If you'd
rather show an initial cooldown, the login response would need to carry one.

## `staff/me` — the console gate

`permissions.ts` is the shared model (`StaffMe`, `can(me, area, action)`,
`canMoveMoney`, `visibleAreas`); `staff-session.ts` is how the server reads it:

```ts
// A console page (Phase 2) gates itself like this:
const me = await requireStaffMe();               // 401 → /ops/session-expired
if (!can(me, "ledger_finance")) redirect("/ops/no-access");
```

`requireStaffMe` turns a dead session into the expired screen rather than a
thrown error; per-area denial is the page's `redirect("/ops/no-access")`, which
is why that screen is protected, not public. Money movement stays its own flag
(`canMoveMoney`) — role-name gated on the backend, so the tri-state role editor
can never grant it.

## Verify (once installed)

```bash
bun run typecheck && bun run lint && bun dev
```

1. `/ops/login` with a superuser → straight in (no 2FA). With a 2FA-enabled
   account → code step showing the masked number; wrong code shows attempts
   remaining, 5 wrong → `code_locked` with a live countdown; "use a backup code"
   swaps the input.
2. 5 bad passwords → `account_locked` (429) with `locked_until` as a live
   "try again in mm:ss".
3. `/ops/forgot-password` → same confirmation for any email. Open
   `/ops/reset?token=…` → set password → "signed out everywhere" → sign in.
4. `/ops/invite/<token>` → preview renders from the public GET; a bad/expired
   token shows the not-found state; accepting signs you into `/ops`.
5. Hit `/ops/campaigns` signed-out → gate bounces to
   `/ops/login?next=%2Fops%2Fcampaigns`; after sign-in you land there. Let a
   session lapse → `/ops/session-expired`.

## Phase 1 is complete

All ten auth screens are in: 01–04 staff plus session-expired and no-access
(this drop), and 38–43 customer (zip 07). Next is Phase 2 — the app shells and
the shared UI kit, where `requireStaffMe` + `visibleAreas` start driving the
console nav.
