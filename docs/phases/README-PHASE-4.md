# Phase 4 — Checkout & payment

The `/checkout` route the detail page points at: order summary, delivery
details, payment method, wallet redemption, the Paystack hand-off, and the
return/confirmation page. Depends on Phases 0–3.

Verified: every file parses; `types.ts` type-checks strict. The rest is
React/Next and checks once installed.

## Flow

```
detail "Join group buy"
  → /checkout?campaign&tier&qty      (guarded; signed-out → /login?next=…)
      POST /shop/orders/  + Idempotency-Key
        ├─ authorization_url present → window.location → Paystack hosted page
        │                              → Paystack returns to /checkout/callback
        │                                 → poll order → "You're in the group buy"
        └─ authorization_url null (wallet covered) → /checkout/callback → paid
```

## Files

```
src/features/checkout/
├─ types.ts         ShipTo, PaymentChannel, CheckoutResult, Wallet, PAID_ESCROW, GHANA_REGIONS
├─ queries.ts       server-only: fetchWallet()
├─ actions.ts       "use server": placeOrder(input, idempotencyKey)
├─ idempotency.ts   client: stable per-(campaign,tier,qty) key in sessionStorage
├─ storage.ts       client: remember the order id for the Paystack return
└─ components/
   ├─ checkout-form.tsx       delivery + payment + wallet + place order
   └─ checkout-callback.tsx   polls the order after payment
src/app/(shop)/checkout/
├─ page.tsx                   summary + form (server → CheckoutForm)
└─ callback/page.tsx          Paystack return (Suspense → CheckoutCallback)
```

## How it works

**The order is placed server-side.** `placeOrder` is a Server Action, so the
customer token stays in the httpOnly cookie and the `Idempotency-Key` rides a
server→Django call. It returns the `CheckoutResponse`; the client decides where
to go — Paystack, or straight to confirmation when wallet covered the order.

**No double charges.** The idempotency key is generated once per
(campaign, tier, quantity) and kept in `sessionStorage`. A refresh, a back-then-
retry, or a resubmit reuses it, so the API replays the same order (200) instead
of creating a second one. It's cleared once the order is confirmed paid, so a
later, genuinely new purchase gets a fresh key.

**Wallet redemption.** If the buyer has a balance, a "use my wallet first"
toggle sends `use_wallet: true`. When the wallet covers the whole order the API
returns `authorization_url: null` with `status: succeeded`, and we skip Paystack
entirely — straight to the confirmed state.

**Confirmation is asynchronous.** Payment is settled by the Paystack webhook, so
the return page polls `GET /shop/orders/{id}/` and treats `escrow_state` of
`held`/`released` as paid. If it hasn't flipped within ~20s it shows a calm
"still confirming — no need to pay again" with a link to the orders list, rather
than a false failure.

**Money stays a string.** The summary shows the tier subtotal (`unit × qty`) and
is explicit that delivery is arranged later and VAT is added at payment — the
authoritative total comes back on the order and is what Paystack charges. Nothing
is computed into a total on the client.

## Backend integration — one thing to confirm

**Paystack's `callback_url` must point at `{APP_URL}/checkout/callback`.** The
`Checkout` request has no callback field, so the return URL is set server-side
(on the transaction init or the Paystack dashboard). The callback page is
deliberately backend-agnostic — it finds the order from the id we stash before
redirecting, not from Paystack's `reference` (there's no order-by-reference
lookup) — so any extra query params Paystack appends are fine, but the buyer
must land on that path. If you use a different path, tell me and I'll move the
route.

## Verify (once installed)

```bash
bun run api:types && bun run typecheck && bun run lint && bun dev
```

1. From a campaign, "Join group buy" → `/checkout` with the summary, delivery
   form (name/phone prefilled from the profile), payment method, and — if you
   have a balance — the wallet toggle. Signed out, it bounces through sign-in and
   back.
2. Place an order → you're sent to Paystack; pay in test mode → you return to
   `/checkout/callback`, which confirms and shows "You're in the group buy".
3. Refresh `/checkout` and place again → same order (no duplicate), because the
   idempotency key persists.
4. With enough wallet balance and the toggle on → no Paystack; straight to the
   confirmed state.

## Next

Phase 5 — post-purchase: the orders list and per-order detail (`/orders/[id]`),
shipment tracking, cancellation/refund, wallet, referrals, and support. The
callback's "View my order" upgrades to the per-order route then.
