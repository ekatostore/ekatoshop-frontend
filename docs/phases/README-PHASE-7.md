# Phase 7 — Fulfilment (ops)

Purchase orders and shipments — the MOQ → PO → shipment flow from the console.
Replaces the `/ops/fulfillment` placeholder. Depends on Phases 0–3 and Phase 6
(reuses its `ResourcePicker`).

Verified: every file parses; fulfilment types + format type-check strict.

## Screens

| Route | What it does |
|---|---|
| `/ops/fulfillment` | Tabbed: **Purchase orders** \| **Shipments**, each with search + stage filter, pagination, and the relevant create action. |
| `/ops/fulfillment/purchase-orders/[id]` | PO detail: lines, supplier payments, and actions — record payment, advance stage. |
| `/ops/fulfillment/shipments/[id]` | Shipment detail: line-level receive, event timeline, and actions — advance stage, flag/clear exception, book last-mile. |

## Files

```
src/features/fulfilment/
├─ types.ts  format.ts (PO/shipment stage orders, labels, stagesAfter, meta)
├─ queries.ts   list/get purchase-orders + shipments
├─ actions.ts   issuePO · recordSupplierPayment · advancePOStage
│               createShipment · advanceShipmentStage · flagException
│               bookLastMile · receiveLine
└─ components/
   ├─ po-table · shipment-table · fulfilment-controls (tabs + filters)
   ├─ issue-po · create-shipment
   └─ po-actions · shipment-actions · receive-line
src/app/ops/(console)/fulfillment/
├─ page.tsx  purchase-orders/[id]/page.tsx  shipments/[id]/page.tsx
```

## How it works

**Two guards, both enforced by Django.** Viewing and the stage/receive/exception/
last-mile actions need the **shipments** area (view / create / edit); issuing a PO
and recording a supplier payment need the **money** flag (Owner/Finance). The UI
shows each control accordingly (`can(me, "shipments", …)` and `canMoveMoney(me)`),
and the Server Actions hit the same guards server-side.

**Stage moves are forward-only.** Both PO and shipment advance dialogs offer only
the stages *after* the current one (`stagesAfter`), so you can't accidentally go
backwards; the backend is still the authority. The shipment advance fans out to
every order in the batch and can carry a stage date, new ETA and note.

**Short-ship receiving.** Each shipment line has a Receive control that records
`units_received`; a shortfall comes back as a discrepancy note, surfaced inline
and in the toast.

**Issue PO / create shipment** are dialogs off the landing tabs: Issue PO picks a
campaign (searchable) with an `allow_below_moq` escape hatch; Create shipment
loads the current POs and groups the checked ones into a shipment with a mode,
route and ETA.

**Money stays a string** — CNY and GHS totals, payment amounts are shown as sent.

## Verify (once installed)

```bash
bun run api:types && bun run typecheck && bun run lint && bun dev
```

1. `/ops/fulfillment` → POs tab lists purchase orders (Issue PO shows for
   Owner/Finance); Shipments tab lists shipments (Create shipment shows for Ops).
   Search and the stage filter live in the URL and reset across tabs.
2. Open a PO → Record payment (deposit/balance) and Advance stage (next stages
   only). Open a shipment → Advance stage (with date/ETA/note), flag/clear an
   exception, book last-mile, and receive line units (try a short count → the
   discrepancy shows).
3. As a role without the money flag, Issue PO and Record payment are hidden; the
   Server Actions 403 anyway.

## Notes

- **Names vs ids.** POs/shipments reference supplier, campaign and PO-line by id
  (no names in these schemas), so tables lean on codes and the shipment line
  shows a short PO id. Resolvable from catalog/campaign endpoints if you want the
  names — say the word.
- **PO picker for shipments** loads the first page of POs as checkboxes — fine
  for a normal backlog; a searchable/paged selector is an easy follow-up if the
  list grows large.
- Depends on Phase 6's `ResourcePicker` (campaign search in Issue PO).

## Next

Phase 8 — money: orders (admin), refunds & payouts, and the ledger/finance
dashboards and reconciliation.
