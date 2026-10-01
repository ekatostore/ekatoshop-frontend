# Secure payout link — public token page

The page a customer lands on from the SMS link that CRM's "Send payout link"
(Phase 9b) generates. Standalone and public — outside the shop shell and the ops
console. Depends on Phases 0–1.

Verified: every file parses.

## Route

`/secure/payout/[token]` → one field (new Mobile Money number) → confirmation.

```
src/features/secure/
├─ actions.ts                 submitPayout(token, momoNumber)  ("use server", publicApi)
└─ components/payout-form.tsx the single-field form + success state
src/app/secure/payout/[token]/page.tsx   centered public card, noindex
```

## How it works

**No session — the token is the credential.** The Server Action calls
`POST /secure/payout/{token}/` through `publicApi()` (straight to Django, no
bearer, no BFF), so it works for a customer who isn't signed in. The route sits
outside the customer/staff protected prefixes, so the proxy lets it through.

**Single-use, fail-closed.** On success the form swaps to a "payout number
updated" confirmation. A burned or expired token comes back as a plain "this
link is invalid or has expired" — no retry loop, nothing leaked about the
account. The page is `noindex` so the private link never lands in search.

**Light validation.** Client checks the number is 9–15 digits before sending;
the backend is the real validator.

## Verify (once installed)

```bash
bun run api:types && bun run typecheck && bun run lint && bun dev
```

1. From CRM (`/ops/customers/[id]` → Send payout link) a link is texted to the
   customer.
2. Opening `/secure/payout/<token>` shows the number field; submitting a valid
   number confirms and burns the token. Re-opening the same link shows the
   expired/invalid message.

## Note

This closes the payout-link loop opened in Phase 9b. It's the only public route
besides sign-in/checkout-callback, and carries no ops chrome by design.
