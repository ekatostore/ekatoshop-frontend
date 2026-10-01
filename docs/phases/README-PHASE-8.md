# Phase 8 — Money (ops)

The money surfaces: **orders** (admin), **refunds & payouts**, and
**ledger / finance**. Replaces the `/ops/orders`, `/ops/money` and `/ops/ledger`
placeholders. Depends on Phases 0–3 and Phase 5 (reuses order status/escrow
formatting).

Verified: every file parses; all type/format modules type-check strict.

## Screens

| Route | Area | What it does |
|---|---|---|
| `/ops/orders` · `/ops/orders/[id]` | orders_customers | Order list (status/escrow/search filters) and detail: facts, ship-to, payments, history, hold/unhold + record-manual-payment. |
| `/ops/money` (Refunds \| Transfers) · `/ops/money/refunds/[id]` | refunds_payouts + **money** | Refund & transfer lists; refund detail with process / resolve; run payout batch; sweep to bank. |
| `/ops/ledger` | ledger_finance | Finance dashboard (float health + cash/liabilities/revenue), trial balance, and reconciliation. |

## Files

```
src/features/ops-orders/    types · queries · actions(hold, record-payment)
  components/ order-table · order-filters · order-actions
src/features/ops-money/     types · format · queries · actions(process, resolve, run-batch, sweep)
  components/ refund-table · transfer-table · money-controls · money-actions · refund-actions
src/features/ops-ledger/    types · queries · actions(reconcile)
  components/ financial-summary · trial-balance · reconciliation
src/app/ops/(console)/
  orders/page.tsx  orders/[id]/page.tsx
  money/page.tsx   money/refunds/[id]/page.tsx
  ledger/page.tsx
```

## How it works

**Area vs money guard.** Each page runs `guardArea(<area>)`. Within orders,
hold and record-payment need `orders_customers` **edit**. Within money, viewing
refunds/transfers needs `refunds_payouts` **view**, but *acting* — process,
resolve, run-batch, sweep — needs the **money** flag (`canMoveMoney`,
Owner/Finance). Buttons show accordingly and the Server Actions hit the same
guards.

**Refund handling mirrors the pipeline.** A queued refund shows "Process now"
(queues the Paystack transfer); a failed one shows "Resolve failure" with the
three documented resolutions (retry / different Mobile Money number / refund to
wallet). The money page also runs the whole queued batch and sweeps the Paystack
balance to the bank.

**The ledger leads with float health.** The dashboard reads the financial
summary and states plainly whether cash covers what's owed (escrow + refunds +
wallet), then shows the trial balance and lets finance run a reconciliation by
pasting provider statement lines (`reference,amount`) to match against the
ledger.

**Money stays a string** — every amount (totals, balances, liabilities) is shown
as sent; nothing is summed on the client.

## Verify (once installed)

```bash
bun run api:types && bun run typecheck && bun run lint && bun dev
```

1. `/ops/orders` filters by status/escrow/search; open one → hold it (with a
   reason) and record a manual payment. Non-edit roles see no action card.
2. `/ops/money` → Refunds and Transfers tabs; a queued refund can be processed,
   a failed one resolved; Run payout batch and Sweep to bank appear only for
   Owner/Finance.
3. `/ops/ledger` shows the float callout + figures, the trial balance, and a
   reconciliation run (paste a couple of `ref,amount` lines).

## Notes

- **Scope of the ledger.** This ships the highest-value finance surface —
  dashboard, trial balance, reconciliation. Journal entries/lines browsing,
  settlements list, `fees/post`, and per-campaign `fail-and-refund` are wired
  endpoints not surfaced here yet; each is a small add on the same pattern
  (fail-and-refund belongs on the campaign detail from Phase 6). Say which you
  want next.
- **Names vs ids** — orders/refunds reference customer/campaign by id; the UI
  leans on codes and the ship-to snapshot. Resolvable if you want names shown.

## Next

Phase 9 — catalog / CRM / platform: products, suppliers, categories, duty &
FX; the customer directory; and settings, roles, notifications templates, audit,
analytics. That closes the console.
