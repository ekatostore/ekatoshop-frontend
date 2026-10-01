# Backend API gaps — console design pass

Cross-reference of the eleven console screenshots against *Backend API
Documentation* (27 Sep 2026). Every item below is something a screen needs
that the API doesn't provide yet.

**How the frontend behaves today.** Nothing crashes on a missing endpoint.

- **Reads** fall back. Global search federates over the existing list
  endpoints. The MOQ confirm dialog computes its figures from the campaign.
  Where there's no fallback, a field is hidden or shows "—".
- **New write endpoints** (change quantity, staff cancel, message buyer, nudge
  test) return a clear "needs a backend endpoint that isn't live yet" error on
  404/405.
- **Extra fields on existing endpoints** are already being sent (e.g.
  `notify_buyers`). DRF ignores unknown keys, so each one starts working the
  day the serializer accepts it, with no frontend release.

Priority key: **P1** = a visible control does nothing or shows wrong data
today · **P2** = a figure is missing or approximated · **P3** = polish.

---

## 1. New endpoints

### P1 · Global search — `GET /api/v1/ops/search/?q=`
Screen: ⌘K search (wireframe 07). Staff, results filtered by the caller's areas.

```json
{
  "took_ms": 38,
  "groups": [
    { "group": "customers", "label": "Customers", "total": 1, "hits": [
      { "id": "a7c4…", "title": "Ama Kyei",
        "subtitle": "024 551 7788 · 9 orders · ₵8,580 held", "href": "/ops/customers/a7c4…" } ] },
    { "group": "orders", "label": "Orders", "total": 3, "hits": [
      { "id": "0b9c…", "code": "KG-10472", "title": "HP 250 G9 #2041 · 2u",
        "status": "Awaiting MOQ", "status_tone": "warn", "href": "/ops/orders/0b9c…" } ] },
    { "group": "transactions", "label": "Transactions", "total": 2, "hits": [
      { "id": "5d6e…", "code": "MM-8841-2Q7", "title": "Payment in · 15 Sep",
        "meta": "+8,580", "meta_tone": "good", "href": "/ops/orders/0b9c…" } ] }
  ]
}
```

- `group` is one of `customers`, `orders`, `transactions`, `campaigns`,
  `products`, `suppliers`, `purchase_orders`, `shipments`.
- `status_tone` is one of `good`, `warn`, `bad`, `neutral`, `info`.
- A phone number must match the customer **and** that customer's orders and
  payments. MoMo and Paystack references must match transactions.
- Today's fallback can't do either of those, because order search matches only
  the order code and there's no staff payments list.

### P1 · Staff cancel & refund — `POST /api/v1/orders/{id}/cancel/`
Screen: order detail → Cancel & refund. Needs `orders_customers` edit, plus
the money guard if the backend requires it for refunds.

```json
{ "reason": "Buyer asked to cancel", "refund_to": "original", "notify_buyer": true }
```

- `refund_to` is `original` or `wallet`.
- Response `201`: `{ "detail": "…", "refund_code": "RF-2312" }`.
- Same guards as the customer cancel: the campaign is short of target and the
  money is held. Write an order event with the staff actor.

### P1 · Change quantity — `POST /api/v1/orders/{id}/change-quantity/`
Screen: order detail → Edit quantity. Header `Idempotency-Key` (the frontend
sends one per dialog opening).

```json
{ "quantity": 3, "notify_buyer": true }
```

- Response `200`:
  `{ "payment_link": "https://checkout.paystack.com/…", "refund_code": null, "new_total": "12870.00" }`
- Increase: keep `unit_price_locked` and create a payment for
  (new − old) × unit price. The extra units count towards `committed_units`
  only once that payment succeeds.
- Decrease: queue a refund for the difference.
- Validate against the per-buyer cap.
- Return a field error on `quantity` when the tier band is exhausted.

### P1 · Message a buyer — `POST /api/v1/engagement/customers/{id}/message/`
Screen: order detail → Message buyer.

```json
{ "channel": "whatsapp", "body": "Hi Ama, about your order KG-10472: …", "order_id": "0b9c…" }
```

- Response: `{ "status": "queued" }`.
- Log it in `notifications/log` and on the order timeline.
- Area: `orders_customers` edit or `messaging` create.

### P1 · MOQ queue and PO preview
Screen: MOQ actions + Confirm MOQ (wireframe 16).

**Queue.** Add `ready_for_po=true` to `GET /campaigns/campaigns/` (MOQ reached,
no PO issued), or add `purchase_order_id` to the campaign object. The frontend
currently makes one `purchase-orders/?campaign=` call per candidate.

**Preview.** `GET /api/v1/fulfillment/purchase-orders/preview/?campaign_id=`

```json
{
  "next_po_code": "PO-0489",
  "orders_count": 143,
  "lines": [ { "description": "Air fryer 5.5L · 220V GH plug", "units": 143,
               "unit_cost_cny": "412.00", "amount_cny": "58916.00" } ],
  "freight_duty_est_ghs": "18400.00",
  "po_total_ghs": "74120.00",
  "funds_to_release_ghs": "97240.00",
  "gross_margin_ghs": "23120.00",
  "gross_margin_pct": "23.8"
}
```

**Why the preview matters.** The design separates supplier unit cost from
freight + duty. The API issues POs at `landed_cost_cny`, so without the preview
the dialog shows "Freight + duty: In landed cost" and derives margin as
held − landed cost × units. The variant description ("220V GH plug") has no
source either.

### P2 · Nudge test and audiences
Screen: nudge composer (wireframe 11).

- `POST /api/v1/campaigns/campaigns/{id}/nudge/test/` with
  `{ "channel": "whatsapp", "body": "…" }`. Sends to the signed-in staff
  member's own 2FA phone or email. Not rate-limited by the 6-hour cooldown.
- `GET /api/v1/campaigns/campaigns/{id}/audiences/` returns rows like
  `[ { "key": "participants", "label": "Committed buyers", "size": 41, "sendable": true } ]`.
  - Keys: `participants`, `viewed_not_joined`, `saved`, `category_list`.
  - "Viewed, didn't join" needs campaign-view tracking, which doesn't exist.
    "Saved it" needs an admin count over saved campaigns.

### P2 · Courier directory — `GET /api/v1/fulfillment/couriers/`
Screen: Book last-mile.

- Rows: `[ { "id": "…", "name": "Bolt Drive", "contracted": true } ]`.
- The frontend uses a fixed fallback list plus "Other courier…".

### P2 · Report schedules — `POST | GET | DELETE /api/v1/ops/reports/schedules/`
Screen: Schedule this report.

```json
{ "report": "campaign-success", "frequency": "weekly", "weekday": "monday",
  "day_of_month": null, "time": "07:00", "timezone": "GMT",
  "recipients": ["kwesi@ekatostore.co", "emma@ekatostore.co"],
  "attachments": ["pdf", "csv"] }
```

- `frequency`: `daily`, `weekly` or `monthly`.
- `weekday` is set only for weekly; `day_of_month` (1–28) only for monthly.
- The existing `GET /ops/reports/` and `/ops/reports/{slug}/` are also
  undocumented.

---

## 2. Fields on existing endpoints

### Admin order object (`GET /orders/`, `GET /orders/{id}/`)

| Field | Priority | Used by |
|---|---|---|
| `po_code`, `purchase_order_id` | P1 | "Ordered · PO-0488" pill; "Chase supplier" link |
| `shipment_stage`, `shipment_location` | P1 | "Customs · Tema" pill; "Book last mile" next action |
| `refund_id`, `refund_status` | P1 | "Refund pending" pill; "Approve refund" link |
| `product_title`, `product_sku`, `product_image` | P2 | Campaign column ("HP 250 G9 #2041"), line item |
| `tier_sequence` | P3 | "T2 · 4,250" (derived from campaign tiers today) |
| `region` | P2 | Region filter |
| `next_action` `{code, label}` | P3 | Overrides the client rule |
| `events[].actor_name` | P2 | Activity ACTOR column (shows "Staff" without it) |
| Notification events on the timeline | P3 | "SMS sent · order_confirmed_v1" |

### Payment object (inside the admin order)

| Field | Priority | Used by |
|---|---|---|
| `provider` ("MTN MoMo", "Visa", "GCB Bank") | P2 | Payment card Method; participants METHOD |
| `provider_reference` ("MM-8841-2Q7") | P2 | Payment card Reference; participants REF; search |
| `card_last4` | P3 | "Visa · 4291" |

### Campaign object

| Field | Priority | Used by |
|---|---|---|
| `purchase_order_id` / `po_issued` | P1 | MOQ queue |
| `extensions_remaining` | P3 | Extend-deadline warning (the limit sits behind `settings_admin`) |

### Shipment object

| Field | Priority | Used by |
|---|---|---|
| `warehouse_location` ("Spintex") | P3 | Book last-mile description (falls back to `route_destination`) |

---

## 3. Request parameters on existing endpoints

### `GET /api/v1/orders/` filters
All of these are already sent by the frontend.

| Param | Priority | Screen |
|---|---|---|
| `search` over customer name and phone (not just code) | P1 | Master orders, participants, search |
| `created_after` (date) | P1 | Master orders "Date: Last 30d" (default view) |
| `region` | P2 | Master orders "Region" |
| `refund_open=true` | P2 | Master orders "Refunds" tab |
| `payment_status` (`confirming`, `failed`) | P2 | Participants "Payment" |
| `chosen_tier` (UUID) | P2 | Participants "Tier" |
| `customer` (UUID) | P2 | Search: orders for a matched phone |

### Tab counts
- **P2** `GET /api/v1/orders/facets/` returning counts per status plus open
  refunds, respecting the other filters. Today the tabs use
  `platform/analytics/operations/`, which ignores filters.

### Write bodies
The frontend already sends each of these; the API ignores them until accepted.

| Endpoint | New field(s) | Priority | Effect |
|---|---|---|---|
| `POST /orders/{id}/hold/` | `reason_code`, `note`, `notify_buyer` | P2 | `on_hold` template; staff-only note. The note is folded into `reason` meanwhile. |
| `POST /campaigns/campaigns/{id}/extend-deadline/` | `notify_buyers` | P1 | `deadline_extended` template to committed buyers |
| `POST /campaigns/campaigns/{id}/nudge/` | `body`, `customer_ids[]`, `send_at` | P1 | Edited message, "Message selected", Schedule. Today the saved template goes to all participants, now. |
| `POST /fulfillment/purchase-orders/issue/` | `notify_buyers` | P1 | `moq_reached_v2` by SMS + push |
| `POST /fulfillment/shipments/{id}/last-mile/` | `pickup_window` (ISO range), `quoted_cost`, `notify_buyers`, `order_ids[]` | P2 | Pickup slot, cost tracking, `delivery_today` template, partial runs |

### CSV export
- **P2** `GET /platform/export/orders/` should accept `status`, `campaign` and
  `created_after`. The frontend sends them from Master orders and Participants
  ("Export CSV" for one campaign).

### Cost estimates
- **P3** Add `unit_cost_ghs` for WhatsApp and push rows in
  `notifications/audiences/`. Only SMS has one today, and `channel-configs`
  needs `settings_admin`.

---

## 4. Existing bugs these screens will hit

From the "Known gaps" table in the API docs, and now on user paths:

- **Unknown IDs return 500 instead of 404.** Affects `purchase-orders/issue/`
  (MOQ confirm) and shipment `last-mile/` (Book last-mile).
- **Customer cancel error codes are wrong.** An unknown order ID returns 500,
  and someone else's order returns 400 instead of 404. Worth fixing in the
  same change as the staff cancel endpoint.

## 5. Checked and not needed

- **Campaign context card.** `committed_units`, `moq_target`, `deadline` and
  `tiers` on the campaign cover the tick bar, the "14h 19m" countdown and
  "Units left at this tier".
- **Master orders Saved views.** Stored per browser in the existing
  ops-filters store. A server model is optional, only if views should follow
  a staff member across devices.
- **"View in ledger".** Links to the journal searched by order code (journal
  descriptions contain it).
