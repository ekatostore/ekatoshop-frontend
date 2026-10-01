# Phase 4 patch — wallet-covered goes straight to success

Two files, replacing their Phase 4 versions. Everything else in Phase 4 already
matched the confirmed Paystack integration; this is the one behavioural tweak.

## What changed

A fully wallet-covered order returns `authorization_url: null` and is already
paid on the 201 — there's no Paystack round-trip and no webhook to wait on. It
was still being routed through the polling path on `/checkout/callback`, which
would poll once before landing on success. Now:

- **checkout-form.tsx** — the wallet-covered branch routes to
  `/checkout/callback?order=<id>&paid=1`.
- **checkout-callback.tsx** — `?paid=1` shows the "paid" state immediately and
  skips polling (still clears the idempotency key + stashed order). The Paystack
  return path is unchanged: no `paid` flag, so it polls `escrow_state` until
  `held`/`released`.

The success screen is the same either way; the difference is a wallet-covered
buyer never sees a "confirming…" spinner for a payment that already happened.

## Integration points this confirms (no code change needed)

- **Callback path** — the page lives at `/checkout/callback`. Set
  `PAYSTACK_CALLBACK_URL=https://<app-domain>/checkout/callback` (a full absolute
  URL, not a path). If it's left empty the Paystack dashboard callback must point
  there instead; if neither is set the buyer never returns.
- **Order id is stashed from the 201** (`order.id`, plus `payment.reference` for
  good measure) before redirecting — the callback reads it back and calls
  `GET /shop/orders/{id}/`. Any `?reference=&trxref=` Paystack appends is ignored.
- **Paid signal** — the customer order exposes `escrow_state`, not the internal
  payment status, so the poll waits for `escrow_state ∈ {held, released}`. This
  assumes `confirm_payment` (on `charge.success`) sets `escrow_state=held`
  synchronously — that's the exact flip the poll watches. Worth a confirm.
- **Auth on return** — `/checkout/callback` is inside the protected shop shell;
  the poll goes through the BFF, which sends the httpOnly cookie, so auth is
  present with no client-side token handling. The sliding session survives the
  redirect round-trip.

## Ready to slot in: `POST /shop/orders/{id}/verify/`

If that synchronous verify lands, the callback becomes: call verify once on
load → confirmed ⇒ show paid immediately; not yet ⇒ fall back to the existing
`escrow_state` poll, with the webhook still the backstop. That removes the
race entirely without changing the page's shape. Happy to wire it when it exists.
