# Phase 5 — Post-purchase & account

The customer side after checkout: orders list + per-order detail with tracking
and self-cancel, wallet, referrals, notifications, and support. With Phases 3–4
this completes the customer app. Depends on Phases 0–4.

Verified: every file parses; the orders/account logic + types type-check strict.

## Screens

| Route | What it does |
|---|---|
| `/orders` | Orders list — status pill, total, paginated. |
| `/orders/[id]` | Order detail: lifecycle timeline, summary, shipment tracking, self-cancel, "get help". |
| `/notifications` | The buyer's notification feed. |
| `/support` | Start a request (subject + message) and your past requests. |
| `/support/[id]` | Thread view with a reply composer. |
| `/account/wallet` | Balance + statement (refunds, referral credit). |
| `/account/referrals` | Referral code (copy-to-share) + earnings. |
| `/account` | Hub — profile + links to all of the above. |

`/orders`, `/notifications`, `/support`, `/account` replace their Phase 2
placeholders; the rest are new.

## Files

```
src/features/orders/
├─ types.ts  format.ts (status/escrow meta, ORDER_STEPS, isCancellable, stageLabel)
├─ queries.ts   fetchOrders / fetchOrder / fetchTracking
├─ actions.ts   cancelOrder
└─ components/  order-card · order-status (timeline) · tracking-panel · cancel-order
src/features/account/
├─ types.ts  queries.ts (wallet, referrals, notifications, support)  actions.ts (create/reply)
└─ components/  wallet-view · referral-view · notification-list · support-list
               · new-support-form · support-thread
src/app/(shop)/
├─ orders/page.tsx  orders/[id]/page.tsx
├─ notifications/page.tsx  support/page.tsx  support/[id]/page.tsx
├─ account/page.tsx  account/wallet/page.tsx  account/referrals/page.tsx
```

## How it works

**Reads on the server, mutations as Server Actions.** Every page fetches with
`serverApi("customer")` (token in the httpOnly cookie); cancel, create-thread
and reply are Server Actions. Pages guard on the cookie and redirect to
`/login?next=…` when it's absent — same posture as the rest of the shop.

**Order lifecycle.** The detail page shows a four-step timeline (Joined →
Ordered → On its way → Delivered) with the current step lit, plus escrow as its
own pill (Paid · held / Refunded). Cancel is offered only while the order is
still `awaiting_moq` (before it's placed with the supplier) — the API queues the
refund and returns a code, which the toast surfaces.

**Tracking is customer-safe and graceful.** `GET /shop/orders/{id}/tracking/`
returns a `detail` string until the order ships; the panel shows a calm "hasn't
shipped yet" note rather than an error, and switches to the stage/ETA/event
timeline once a shipment exists. A flagged exception shows a reassuring banner.

**Support in one step.** The thread-create body takes only `subject` (+ optional
`order`), so `createSupportThread` creates the thread and posts the first message
as the opening reply — the buyer just types a subject and a message. From an
order, "get help" pre-links the thread to that order via `?order=`.

**Money stays a string** everywhere — wallet balances, order totals, referral
credit are parsed only to display.

## Verify (once installed)

```bash
bun run api:types && bun run typecheck && bun run lint && bun dev
```

1. After a checkout, `/orders` lists it; open it → timeline, summary, tracking
   ("not shipped yet"), and — while awaiting target — a Cancel order button that
   refunds and shows a refund code.
2. `/account` links out to wallet (balance + statement), referrals (copy the
   code), notifications, and support.
3. `/support` → start a request → lands on the thread; reply and it appears.

## Notes

- **Phase 4 callback** can now point "View my order" at `/orders/{order.id}`
  instead of the list — the per-order route exists as of this phase. One-line
  change in `checkout-callback.tsx` (`orderHref`); say the word and I'll patch it,
  or fold it in when the verify endpoint lands.
- Cancel reasons are sent as plain strings using the documented enum values
  (`changed_mind`, `taking_too_long`, …) with our own labels.
- Stale-cookie edge: a present-but-expired session makes the first fetch 401;
  consistent with the app, that surfaces rather than being silently swallowed —
  the sliding session makes it rare.

## The customer app is complete

Discovery (3), checkout (4) and post-purchase (5) are all in. Next is the ops
console — Phases 6–9 (campaigns, fulfilment, money, catalog/CRM/platform),
starting with campaign management.
