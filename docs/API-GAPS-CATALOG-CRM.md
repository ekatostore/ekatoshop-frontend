# Backend API gaps — catalog, CRM, messaging & analytics design pass

Wireframes 27–36. Same approach as the earlier passes: the UI **calls a
proposed endpoint and falls back** to what exists, or **sends an extra field
Django currently ignores**. Nothing here blocks deploying the frontend. Paths
are under `/api/v1/`.

Legend: **[new]** endpoint · **[field]** serializer field / filter · **[rule]**
behaviour or permission · **[decide]** product decision.

## Decisions (resolved)

| Question | Decision | Spec below |
|---|---|---|
| Template bodies per channel or per language? | One body per **language + channel** | §6 |
| Duty class on subcategories? | **Nullable on subcategories = inherit the parent's** | §2 |
| Who may record cash / MoMo on staff-placed orders? | **Money permission (Owner/Finance) only** | §5 |

Still open: who owns `landed_cost_last` (§1) and what `recipient` on the
notification log filters by (§4).

---

## 1. Product catalog & editor (27, 28)

- [ ] **[field] Product:** `local_retail_ref` (GHS, "Local retail ref ₵" — sent
  on save now), `default_supplier_name`, `campaign_count`,
  `live_campaign_count` ("3 · 1 live"). *Today:* supplier names come from the
  supplier list, live counts from scanning live campaigns; the total campaign
  count isn't shown.
- [ ] **[new] `POST catalog/products/bulk-import/ { "rows": [...] }`** →
  `{ "created", "failed": [{ "sku", "detail" }] }`. *Today:* one create per row.
- [ ] **[decide — still open] Who owns `landed_cost_last`?** The editor lets staff type it
  (the design shows it editable) but campaigns also update it. Either make it
  read-only in the API and computed, or keep it editable as the planning figure.
- [ ] *(nice)* `ordering=-updated_at` on products.

## 2. Categories (28 drawer, 29)

- [ ] **[field] Category:** `is_visible` (drives customer Browse; sent on save
  now), `image_url` (icon/cover; sent now), `product_count`,
  `live_campaign_count`. *Today:* product counts cost one request per category
  (max 40); live counts come from scanning live campaigns.
- [ ] **[new] `POST catalog/categories/reorder/ { "order": [{ "id", "sort_order", "parent" }] }`**
  in one transaction. *Today:* one PATCH per row.
- [ ] **[rule] Delete protection:** refuse `DELETE categories/{id}/` while
  products or subcategories reference it (the drawer blocks it client-side).
- [ ] **[rule] Duty class inherits on subcategories (decided).**
  - Make `Category.duty_class` nullable. Validation: required when `parent` is
    null; may be null when `parent` is set (= inherit).
  - Moving a category with `duty_class = null` to top level → 400
    `{"duty_class": ["Top-level categories need a duty class."]}` (the frontend
    already blocks this and sends the same field error shape).
  - **Landed-cost estimates and every other duty lookup use the effective
    class** (own, else parent's). Put that in one model method, e.g.
    `Category.effective_duty_class`.
  - **[field]** Expose `effective_duty_class` (uuid) and have `duty_class_name`
    describe the effective class. The UI falls back to looking up the parent.
  - Existing rows keep their explicit class. Optional data migration: null out
    subcategories whose class equals their parent's so they follow future changes.
  - After the change, run `bun run api:sync`; the frontend casts the category
    body until the schema says `duty_class: string | null`.

## 3. Suppliers (30, 31)

- [ ] **[field] Supplier:** `created_at` ("Supplier since Mar 2024"),
  `po_count`, `avg_lead_days` (actual, from delivered POs).
- [ ] **[field] `supplier` filter on `fulfillment/purchase-orders/`.** *Today:*
  searches by company name and keeps exact matches.
- [ ] **[rule] Keep `on_time_rate` / `defect_rate` computed** from POs and
  receipts rather than editable (the form no longer sends them).

## 4. Customers (32, 33)

- [ ] **[field] `customer` filter on `orders/`.** *Today:* the profile searches
  orders by the customer's phone and keeps rows whose `customer` matches (up to
  4 pages).
- [ ] **[field] Customer detail:** `addresses` (line1, line2, area, city,
  is_default, delivery_fee, contact_phone), `pay_method {provider, number}`,
  `payout {provider, number}`, `referred_count`, `refunded_total`,
  `cancelled_by_buyer`. *Today:* addresses come from the ship-to snapshots on
  their orders, the pay method from the latest successful payment (no number),
  refunded from their refunds, buyer cancellations from cancel reasons.
- [ ] **[new] `PATCH engagement/customers/{id}/`** for staff (email, preferred
  channel, language). The endpoint is GET-only today; "Edit" on the Contact card
  calls it and reports "not live yet" until then.
- [ ] **[field] `author_name` on customer notes** ("Kwesi Otoo · 12 Aug").
- [ ] **[decide — still open] Confirm `notifications/log/?recipient=`** takes the
  customer id (the Messages tab sends the id).
- [ ] *(nice)* **[new] `GET engagement/customers/{id}/activity/`** — the Activity
  list is assembled from orders, payments and refunds; support-thread events
  ("payout number updated") need the backend.

## 5. Staff-placed orders (31)

- [ ] **[new] `POST ops/customers/{id}/orders/`**
  ```json
  { "campaign": "uuid", "quantity": 1, "address": "uuid|null",
    "payment": { "method": "momo", "reference": "MM-8846-9XR" } }
  // or { "method": "cash", "received_by": "Nii Armah" }
  // or { "method": "payment_link" }   → order unconfirmed, Paystack link texted
  ```
  → `{ "id", "code" }`. Server rules: live campaigns only, per-buyer cap, tier
  price locked at payment, delivery fee from the address. MoMo/cash should
  record a manual payment, hold it in escrow, and write the audit log; the MoMo
  reference should match up at reconciliation.
- [ ] **[rule] Recording money is Owner/Finance only (decided).**
  - `payment.method` `momo` or `cash` → require the money permission (the same
    guard as refunds and supplier payments); anyone else → 403.
  - `payment_link` → `orders_customers:create` is enough; no money is recorded.
  - Write the actor to the audit log and the payment (`recorded_by`), and keep
    the MoMo reference unique so reconciliation can match it.
  - The frontend only offers MoMo/cash to Owner/Finance; everyone else sees them
    disabled ("Owner or Finance only") with the payment link preselected.

## 6. Messaging (34)

- [ ] **[field] `channel` on template translations (decided): one body per
  language + channel.**
  - Add `TemplateTranslation.channel` — `sms | push | whatsapp | email`,
    nullable. Unique on (template, language, channel) with NULLs *not* distinct
    (Django 5 `UniqueConstraint(..., nulls_distinct=False)`), so there's at most
    one shared row per language.
  - Existing rows keep `channel = null` and act as the language's **shared**
    wording. No data migration needed.
  - **Send-time resolution:** exact (language, channel) → shared (language,
    null) → the same two steps for `en`. The frontend picks bodies the same way
    (editor and nudge composer).
  - Accept `channel` on POST/PATCH `notifications/translations/` (the editor
    sends it now: saving a channel tab creates that channel's row and leaves the
    shared row alone) and return it on reads. *(Optional:)* `?channel=` filter.
  - Nudges (`campaigns/{id}/nudge/`) should resolve the body per channel too.
- [ ] **[field] `sent_30d`** per template (or a `template` field on the log so it
  can be counted).
- [ ] **[new] `POST notifications/templates/{id}/test/ { "channel", "body" }`** —
  sends the rendered message to the signed-in staff member → `{ "sent_to" }`.
- [ ] *(nice)* **[new] preview endpoint** rendering a template against a real
  order/customer. *Today:* fixed sample values.
- [ ] **[field] SMS price setting** (`sms.cost_per_segment`). *Today:* ₵0.09 in
  code.
- [ ] **Content issue worth knowing:** "—" and "₵" force Unicode SMS (70
  chars/segment). The design's `moq_reached_v2` sample is 3 segments, not 1.
  The editor now warns about this.

## 7. Analytics (35, 36)

Full request/response contract, slugs and a worked example:
[`REPORTS-API-CONTRACT.md`](REPORTS-API-CONTRACT.md).


- [ ] **[field] `GET ops/reports/?window=30d|90d|12m`** should also return
  ```json
  { "kpis": [{ "label", "value", "sub", "subTone", "href" }],
    "funnel": [{ "label", "count", "share" }], "funnel_note": "…",
    "top_categories": [{ "name", "units" }],
    "failure_reasons": [{ "label", "count" }] }
  ```
  *Today:* KPIs come from the existing tiles plus platform/analytics/campaigns,
  the funnel from the conversion drill-down, top categories from committed
  units on campaigns in the window.
- [ ] **[field] Average order value** (and units per order) — no source today.
- [ ] **[field] A failure reason on failed campaigns** (e.g. `failure_reason`:
  `moq_too_high | window_too_short | price_above_retail | other`).
- [ ] **[field] Segment params on drill-downs and their CSV export:** `channel`
  (whatsapp | sms | organic | referral), `device` (android | ios | web), `buyer`
  (new | repeat), `compare` (previous | last_year | none). The UI sends them now.
- [ ] **[field] `window` accepts `12m`.**

---

### Still open from earlier passes
See `docs/API-GAPS.md` (orders, search, MOQ) and `docs/API-GAPS-FINANCE.md`
(refunds, ledger, reconciliation, POs, shipments).
