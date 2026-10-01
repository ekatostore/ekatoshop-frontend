# Phase 9b — CRM (ops)

The customer directory and profile. Replaces the `/ops/customers` placeholder.
Depends on Phases 0–3. Area: `orders_customers` (view to browse, **edit** to
act).

Verified: every file parses; CRM types type-check strict.

## Screens

| Route | What it does |
|---|---|
| `/ops/customers` | Directory — search (name/phone/email), active/suspended filter, pagination; columns for orders, lifetime value, held funds, status. |
| `/ops/customers/[id]` | Profile: stats (orders, lifetime value, held funds, wallet), verified phone, referral code, channel/language, orders-by-status, notes, and actions. |

## Files

```
src/features/crm/
├─ types.ts  queries.ts (list · detail · notes)  actions.ts (suspend · payout-link · note)
└─ components/ customer-table · customer-filters · customer-actions · notes-panel
src/app/ops/(console)/customers/
├─ page.tsx  [id]/page.tsx
```

## How it works

**View vs act.** The pages run `guardArea("orders_customers")`; suspend /
un-suspend, sending a payout link, and adding notes all need `orders_customers`
**edit** — the action bar and the note composer only render for edit roles, and
the Server Actions enforce it too.

**Suspend is a real lever.** It signs the customer out everywhere and blocks
ordering (backend); the dialog says so, and un-suspend reverses it. The status
pill on the list and header reflects it.

**Secure payout link.** "Send payout link" texts the customer a single-use link
to update their Mobile Money number — the staff never type it, which is the point
(the customer confirms their own number).

**Money stays a string** — lifetime value, held funds, wallet balance shown as
sent.

## Verify (once installed)

```bash
bun run api:types && bun run typecheck && bun run lint && bun dev
```

1. `/ops/customers` → search and filter by status; open a profile.
2. Add an internal note; suspend then un-suspend (watch the pill flip); send a
   payout link. As a non-edit role, the action bar and composer are gone.

## Notes

- The customer receives the payout link by SMS and opens it on a **public**
  page (`POST /secure/payout/{token}/`). That public token page is a small
  standalone route not built here — say the word and I'll add it.
- List columns lean on the aggregate figures the API returns; no extra fetches.

## Remaining in Phase 9

- **9c — Platform:** settings groups, the roles editor, notification templates /
  translations / log, channel configs, audit log, the campaigns & operations
  analytics dashboards, and catalog CSV import / data export. That closes the
  console.
