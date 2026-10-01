# Backend API gaps — finance & fulfilment design pass

The frontend for wireframes 17–26 is built against the current API. Where the
API is missing something, the UI either **calls a proposed endpoint and falls
back** to what exists today, or **sends an extra field Django currently
ignores**. Nothing below blocks deploying the frontend; each item upgrades a
fallback to the real thing. Paths are under `/api/v1/`.

Legend: **[new]** endpoint doesn't exist · **[field]** add to an existing
serializer · **[rule]** behaviour/permission change · **[bug]** · **[decide]**
needs a product/accounting decision.

---

## 1. Refunds (wireframes 22, 23)

- [ ] **[new] `GET finance/refunds/summary/`** — the four cards.
  ```json
  { "queued": {"count": 9, "amount": "61300.00"},
    "processing": {"count": 6, "amount": "13000.00"},
    "completed_30d": {"count": 48, "amount": "212880.00"},
    "failed": {"count": 2, "amount": "9320.00"} }
  ```
  *Today:* the page pages through each status list (max 200 rows each) and
  shows "₵ —" when a status has more.
- [ ] **[field] Refund payout destination.** Add `destination_provider`
  (`mtn_momo | telecel_cash | at_money | card | bank | wallet`) and
  `destination_masked` (`"024…7788"`, `"…4291"`). Today `destination_method`
  copies the customer's *preferred contact channel*, which says nothing about
  where the money goes. Drives the DESTINATION column and the batch breakdown.
- [ ] **[field] Refund buyer fields:** `customer_id`, `customer_phone`,
  `campaign_id`. *Today:* the failed-refund dialog reads the order to find them
  (needs `orders_customers:view`).
- [ ] **[field] `failure_code`** (e.g. `wrong_number`, `insufficient_balance`)
  alongside `failure_reason`, and **`last_attempt_at`** ("2 · last 13 Sep").
  *Today:* the pill guesses "wrong number" from the provider message text.
- [ ] **[field] Filters:** `completed_after=<iso>` (for "Completed (30d)") and
  `id__in=` (so a partial batch can be one call).
- [ ] **[field] `run-batch` body: `{ "notify_buyers": true }`** — SMS
  `refund_completed` to each buyer on `transfer.success`. The UI sends it now.
- [ ] **[new, optional] `POST finance/refunds/process-batch/ { "ids": [...] }`**
  — process only the ticked refunds. *Today:* the UI loops
  `refunds/{id}/process/`.
- [ ] **[field] `resolve` body `note`** — the support note the design requires
  for a manually entered number. The UI sends it now.
- [ ] **[rule] Owner approval for `manual_number`.** The design says "Requires a
  support note and Owner approval". Suggest: Finance submits → refund goes to
  `pending_approval` → Owner approves → retried. Needs a status + approve
  endpoint, or restrict `manual_number` to Owner.
- [ ] **[rule] Store credit needs buyer acceptance in-app.** Today
  `store_credit` converts immediately. Design: offer → buyer accepts in the
  app → wallet credited. Needs an offer state and a customer-side accept
  endpoint.

## 2. Failed campaign queue (wireframe 21)

- [ ] **[field] Queue filter** on `GET campaigns/`: e.g.
  `refund_pending=true` (deadline passed, below MOQ, `held_ghs > 0`). *Today:*
  the UI scans up to 100 live/closing/failed campaigns and filters locally.
- [ ] **[decide][bug?] What the closing job does below MOQ.** The design says
  "Auto-cancelled at deadline. Confirm to release refunds". The docs say the
  system job can move a campaign to `failed`, but `fail-and-refund` only
  accepts `live`/`closing`. If the job sets `failed` **without** queueing
  refunds, those campaigns can never be refunded from this screen. Either:
  (a) the job leaves them in `closing` until Finance confirms, or
  (b) add **`POST finance/campaigns/{id}/queue-refunds/`** for `failed`
  campaigns that still hold money. The UI surfaces the error until then.
- [ ] **[field] `closed_at`** on campaigns (policy day counts from it; the UI
  uses `deadline`).

## 3. Financial dashboard (wireframe 26)

- [ ] **[new] `GET platform/analytics/financial/?month=YYYY-MM&detail=dashboard`**
  returning exactly what the page shows:
  ```json
  { "month": "2026-09", "monthLabel": "Sep 2026", "isCurrentMonth": true,
    "held": 86214000, "heldCampaigns": 24, "heldOrders": 412,
    "releasedMtd": 51230000, "moqHitMtd": 9,
    "refundLiability": 7430000, "refundBuyers": 21, "failedCampaigns": 3,
    "netFloat": 93614200, "coverRatio": 1.09,
    "weeks": [{"label": "w29", "held": 0, "released": 0}],
    "risk": {"above80": 0, "mid": 0, "below40": 0},
    "margin": {"revenue": 0, "cogs": 0, "gross": 0, "freightDuty": 0, "netPct": 14.9} }
  ```
  (amounts in pesewas). *Today:* assembled from 11 `ledger/accounts/balances/?as_of=`
  snapshots plus campaign/PO/ops lists — correct but ~20 requests per load.
  "Released" is approximated as escrow debits minus refunds-payable credits.
- [ ] **[decide] Freight + duty isn't modelled separately.** It sits inside
  landed cost / COGS, so the card shows "in landed cost" and net margin =
  gross ÷ revenue. To match the design, post freight and duty to their own
  expense accounts (e.g. 5200 Freight, 5210 Import duty).
- [ ] **[field] `float_cover_ratio` for a past date** — today only "now";
  the page computes it from snapshots.

## 4. Transaction ledger (wireframe 25)

- [ ] **[new] `GET ledger/cash-movements/?date=YYYY-MM-DD`**
  ```json
  { "closing_balance": "936142.00",
    "rows": [{ "id": "…", "posted_at": "…", "kind": "payment|supplier|refund|release|other",
               "counterparty": "Ama Kyei · KG-10472", "reference": "MM-8841-2Q7",
               "amount": "8580.00", "balance_after": "936142.00",
               "status": "Settled · held", "status_tone": "good" }] }
  ```
  *Today:* built from that day's journal entries (lines on 1000/1010), with the
  running balance walked back from the end-of-day balance. Counterparty is the
  entry description, reference is regex-extracted, and status is generic
  (Received / Recorded / Sent) because journal entries don't carry source state
  ("Awaiting confirm", "Processing").
- [ ] **[decide] Is a release a cash movement?** The design shows
  "Release −₵97,240 · Campaign #2038 → operations" leaving the holding account.
  In the ledger a release is Dr Escrow / Cr Revenue — no cash moves, so it
  won't appear. If releases should sweep cash from the holding account to an
  operating account, add that account and post the transfer.
- [ ] *(optional)* `GET ledger/cash-movements/export/?date=` — the UI builds the
  CSV in the browser today.

## 5. Reconciliation (wireframe 24)

- [ ] **[field] Line fields:** `phone`, `ledger_label` ("KG-10472 · payment in"),
  `order_id`, `refund_id`. The UI already sends `phone` per statement line.
- [ ] **[field] Accept provider values** `mtn_momo | telecel_cash | at_money`
  (plus `paystack`).
- [ ] **[new] `POST finance/reconciliations/{id}/accept/`** → `{ "accepted": 142 }`;
  add `accepted_at` to the run.
- [ ] **[new] `POST finance/reconciliation-lines/{id}/resolve/`**
  ```json
  { "action": "attach_order", "order_code": "KG-10480", "note": "…" }
  { "action": "accept_provider_amount", "note": "…" }   // posts an adjustment
  { "action": "flag", "note": "…" }
  ```
- [ ] **[bug] `missing_at_provider` is computed against all ledger history**,
  not the statement day, so every old transfer shows as missing. Scope it to the
  statement date (± settlement lag).

## 6. Purchase orders (wireframes 17, 18, 19)

- [ ] **[new] `POST fulfillment/purchase-orders/`** — manual PO:
  ```json
  { "supplier": "uuid", "campaign": "uuid|null",
    "lines": [{"product": "uuid", "quantity": 40, "unit_cost_cny": "1180.00"}],
    "payment_terms": "30% deposit / 70% on BL", "required_ship_date": "2026-10-20" }
  ```
  → `{ "id", "code" }`. No escrow moves. Restock POs (no campaign) are allowed.
- [ ] **[field] Filter `overdue=true`** (ETA passed, stage before `shipped`).
  *Today:* scans 4 pages.
- [ ] **[field] PO fields:** `shipment_id`, `shipment_code` ("Shipped ·
  BL-77213"), `received_at` ("done 2 Sep"), `deposit_sent_at`,
  `deposit_confirmed_at`, `deposit_due_cny`.
- [ ] **[field] `pay` body: `amount_cny`, `method`** ("Bank wire · Stanbic").
  The UI sends both now; `amount` stays the GHS charged.
- [ ] **[rule] Deposit → production.** The design says confirming the deposit
  "moves the PO to production". Today `pay` stops at `deposit_confirmed`, and
  Finance can't advance stages (no `shipments:edit`). Either move straight to
  `in_production` on deposit, or let the money guard advance that one step.
  *Today:* the UI advances only when the viewer has `shipments:edit`.
- [ ] **[new] `POST fulfillment/purchase-orders/{id}/send/`** — email the PO PDF
  to the supplier → `{ "sent_to": "lily@…" }`. *Today:* falls back to a
  `mailto:` draft.
- [ ] **[new] Server-side PO PDF** (`GET …/{id}/pdf/`). *Today:* "Download PDF"
  prints the page (print styles hide the console chrome).
- [ ] **[field] Supplier unit cost in CNY per product** (e.g.
  `supplier_unit_cost_cny` on product or a supplier price list) to pre-fill
  "Cost ¥" on manual POs.
- [ ] **[rule] FX read access.** `campaigns/fx-rates/` needs `settings_admin`;
  Ops/Finance can't see the "PO total (₵ at BoG + 2%)". Allow read for
  campaigns/shipments/ledger viewers (or expose `current-rate/`).
- [ ] **[new] Company profile setting** (legal name, address, TIN, email) for
  the PO header. *Today:* `NEXT_PUBLIC_COMPANY_*` env vars, defaulting to the
  design's values.

## 7. Shipments (wireframes 19, 20)

- [ ] **[field] Shipment fields:** `supplier_name`, `warehouse_location`
  ("Spintex"), `delivered_order_count` ("Delivered 118/120", "0 / 38 orders").
- [ ] **[field] Per-stage dates/estimates** (e.g. `stage_estimates:
  {"warehouse": "2026-09-18", "out_for_delivery": "20–22 Sep"}`) for the
  stepper's "est." lines. *Today:* from events and the overall ETA.
- [ ] **[new] `POST fulfillment/shipments/import-tracking/ { "rows": [...] }`**
  → `{ "applied", "failed": [{code, detail}] }`. *Today:* the UI finds each
  shipment by code and calls `advance-stage/` per row.
- [ ] **[new] Per-stage buyer templates + preview** (`shipment.customs`,
  `shipment.warehouse`, …) — the dialog shows the copy buyers will get. Today
  there's one `shipment.stage_change` template; the UI composes the preview.
- [ ] **[field] Channel choice** for stage notifications (design: "push, 38
  recipients").

---

### Still open from the first design pass (`docs/API-GAPS.md`)

Search endpoint; staff cancel / change-quantity / message-buyer; MOQ preview
and `ready_for_po`; order fields `po_code`, `shipment_stage`, `refund_status`;
order filters `created_after` and name/phone search; `notify` flags on
extend-deadline, issue-PO and hold; nudge `body`/`customer_ids`/`send_at`;
report schedules; couriers.
