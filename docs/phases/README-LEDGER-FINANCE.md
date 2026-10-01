# Ledger browser, settlements, fees & fail-and-refund

The remaining wired-but-unscreened finance surfaces. Depends on Phases 0–3 and
Phase 8 (ledger), Phase 6 (campaigns), and the backend catch-up (zip 24).

Verified: every file parses; ledger types type-check strict.

## What's new

### 1. Ledger is now tabbed: Overview · Journal · Settlements (`/ops/ledger`)

- **Overview** — the existing float summary + trial balance + reconciliation,
  plus a money-gated **Post collection fees** button (`POST /finance/fees/post/`).
- **Journal** — a double-entry browser over `GET /ledger/journal/`: filter by
  source type, date range (`posted_from`/`posted_to`) and search; expand any
  entry to see its balanced debit/credit lines (with `account_name`). Entries
  carry their lines, so expanding is free. Paginated.
- **Settlements** — `GET /finance/settlements/` list + a **Record settlement**
  dialog (`POST`, `ledger_finance` edit).

### 2. Fail & refund on the campaign (`/ops/campaigns/[id]`)

A money-gated **Fail & refund** control on the campaign lifecycle
(`POST /finance/campaigns/{id}/fail-and-refund/`) for a live / closing /
target-met campaign that won't reach MOQ — refunds every held order and reports
how many were queued.

## Files

```
src/features/ops-ledger/
├─ types.ts  queries.ts  actions.ts   (extended: journal/settlements/fees)
└─ components/ ledger-tabs · journal-browser · settlements-panel · post-fees
src/features/ops-campaigns/
├─ actions.ts                         (adds failAndRefund)
└─ components/lifecycle-actions.tsx   (adds Fail & refund)
src/app/ops/(console)/
├─ ledger/page.tsx                    (restructured into tabs)
└─ campaigns/[id]/page.tsx            (passes canMoney)
```

## Gating

- Ledger page: `guardArea("ledger_finance")`. Journal & settlements view with
  it; **Record settlement** needs `ledger_finance` edit.
- **Post fees** and **Fail & refund** need the **money** flag (`canMoveMoney`,
  Owner/Finance) — hidden otherwise, and the Server Actions enforce it.

## Apply

Copy each file over the same path. Replacements: `ops-ledger/{types,queries,
actions}.ts` and `ledger/page.tsx` replace zip 17; `ops-campaigns/actions.ts`
and `lifecycle-actions.tsx` replace zip 15; **`campaigns/[id]/page.tsx` replaces
the zip 24 copy** (it's the names version plus `canMoney`). New files: the four
ledger components. Then `bun run api:types && typecheck && lint`.

## That's the console fully surfaced

Every documented staff endpoint now has a screen. The only remaining niceties
are cosmetic (e.g. richer journal-line drill-through by subledger dimension), not
missing capability.
