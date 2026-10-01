# Finance & fulfilment design pass (wireframes 17–26)

Thirteen screens rebuilt to the designs, responsive down to phone width.
Backend gaps: [`docs/API-GAPS-FINANCE.md`](../API-GAPS-FINANCE.md).

| Screen | Route |
|---|---|
| Refunds | `/ops/money?status=queued\|processing\|completed\|failed` |
| Process queued refunds (dialog) | Refunds → "Process N queued" (or tick rows) |
| Failed refund (dialog) | Refunds → a failed row's pill, or refund detail |
| Failed campaign queue | `/ops/campaigns/failed` |
| Financial dashboard | `/ops/ledger?month=YYYY-MM` |
| Transaction ledger | `/ops/ledger?tab=journal&date=YYYY-MM-DD` |
| Reconciliation | `/ops/ledger/reconciliations`, `/[id]` |
| Purchase orders (+ detail panel) | `/ops/fulfillment?po=<id>` |
| Confirm deposit (dialog) | PO panel / PO detail → "Mark deposit confirmed" |
| New purchase order | `/ops/fulfillment/purchase-orders/new` |
| PO document | `/ops/fulfillment/purchase-orders/<id>/document` |
| Shipments | `/ops/fulfillment?tab=shipments&focus=<id>` |
| Advance stage (dialog) | Shipments → "Apply to N orders" / "Advance stage for batch" |

Also kept reachable: transfers & sweeps (`/ops/money?tab=transfers`), journal
entries, trial balance + post fees, settlements (`/ops/ledger?tab=entries|accounts|settlements`).
Old `?tab=journal&search=` links land on journal entries.

## Responsive approach
- `PagePanel`: header actions wrap full-width under the title on phones.
- `KpiGrid`: 4-up from `lg`, 2-up below.
- Every table is `hidden md:block` and paired with `MobileRows` (stacked cards).
- Shipment stepper: horizontal from `md`, vertical list on phones.
- PO board: side panel below the list on small screens (rows link to `#po-detail`).

## New shared UI
`PagePanel`, `KpiCard`/`KpiGrid`, `MobileRows`/`MobileRow`, `RadioCards`,
`LinkTabs`, `DateButton`, `FilterSelect bare`, Button `intent="critical"`
(filled red for irreversible money-out). Print: the console rail and top bar
are `print:hidden`.

## Behaviour notes
- Refund policy day and failed-campaign "Day X of 5" count **working days**
  (Mon–Fri) after close/creation; public holidays aren't known client-side.
- Confirming a failed campaign opens a confirmation first (it queues money).
- Confirm deposit records the payment, then advances the PO to
  `in_production` only if the viewer can edit shipments (see gap list).
- Tracking CSV: `code,stage[,date][,eta][,note]`; stage accepts labels
  ("Warehouse", "in transit").
- Statement CSV: header detected in any order (reference / transaction id,
  amount, phone / msisdn); otherwise `reference,amount[,phone]`.

## Verify locally
```bash
bun install
bun run typecheck
bun run test --run  # adds working-days, refunds format, statement parser,
                    # fulfilment format, tracking CSV suites
bun run lint
```
