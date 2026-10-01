# API gaps — Shop, campaign, checkout & payments

> **Status (28 Sep 2026):** delivered by the backend — S1–S12, S14, S15, S17 (see the backend change note). Not in that drop: S13, S16. The frontend is wired to every delivered item it has a part in (S14 caching is transparent); see `docs/phases/README-SHOP-CHECKOUT.md`.

Cross-reference of the 20 storefront designs (home feed, category browse,
search, campaign detail, join sheet, checkout, payment states, confirmation,
product requests) against the backend API docs v2 and the generated OpenAPI
schema. All payments go through **Paystack**.

Priority key: **P1** = money or pricing can be wrong, or a designed flow
can't work · **P2** = a designed element is missing or approximated · **P3**
= polish.

**Summary.** Browsing works today, but the money path doesn't match the
designs, and two holes let the browser set part of the price. The tier model
in the designs (campaign-wide bands) is the opposite of what checkout does
(per-order limits); the API docs already list this as a known gap. The
in-app "Approve on your phone" MoMo screen needs Paystack's Charge API,
which isn't wired. Product requests never progress, because no endpoint can
change their status.

**Decisions needed before building** are at the end (D1–D4). D1 in
particular changes what several screens say.

---

## Screen coverage

| Design | Works today? | Blocked or approximated by |
|---|---|---|
| Home feed (mobile A/B, desktop) | Partly | Tab counts, "Near MOQ" / "Closing soon" filters, "Closest to MOQ" sort (S8); current tier, retail price, buyer count (S7) |
| Category browse | Partly | Subcategory roll-up, status filters, sort (S8) |
| Search & filters | Partly | Price, status and delivery filters; facet counts; closed campaigns with "Notify me" (S8); search matching only the title (S8) |
| Campaign detail — before MOQ (A/B, desktop) | Partly | **Tier bands (S1)**; retail and savings, buyers, estimated delivery (S7); Buyers tab (S9); delivery fee (S3) |
| Campaign detail — target met | No | Fulfilment timeline and MOQ-reached date (S10); supplier and PO banner (D2) |
| Join pre-order sheet | **Wrong totals** | Tier (S1); delivery fee (S3); one server quote (S3) |
| Checkout (mobile + desktop) | **Unsafe** | Buyer-supplied `tier_id` and `delivery_fee` (S1, S3); saved card (S5) |
| Payment — MoMo prompt | No | Charge API, prompt status, resend, OTP fallback, switching method (S4) |
| Payment — bank transfer | No | D3 / S12 |
| Order confirmation | Partly | Receipt fields, estimated delivery (S11); progress ✅ |
| Request a product (form) | Partly | Photo upload for buyers (S6) |
| Request received / My requests | No | Status never changes; "people asking"; linked campaign (S6) |

---

## P1

### S1 — One tier model: campaign-wide bands, chosen by the server

The designs price by **where the campaign is**: at 78 of 100 units, anyone
joining gets "Tier 2 · 50–99 units — current" at ₵4,250, whether they buy
1 or 5. Checkout today treats a tier's min/max as **limits on one order**
and **takes `tier_id` from the browser**. So a buyer can send the Tier 3
id (₵3,950) with quantity 1 and be charged the cheaper price, or be
pushed into Tier 1 by ordering 2. The current frontend works that way too:
its join panel lets the buyer pick any tier.

- [ ] Tiers become bands on `committed_units` (paid units). The **server**
      picks the tier: the band containing `committed_units` when the order
      is created, before counting this order's units.
- [ ] `tier_id` on checkout becomes optional and is only a check. If it
      doesn't match the current band, return `409 tier_changed` with
      `{current_tier: {id, label, unit_price_ghs}}`, so the join sheet can
      say "The price just changed to ₵3,950" and let the buyer confirm.
- [ ] Shop campaign adds `current_tier_id`, and each tier gets
      `state: "closed" | "current" | "upcoming"` plus `units_to_unlock`.
      The screens draw "Closed / current / Unlocks at 100" from these
      rather than computing them.
- [ ] Per-buyer cap and stock checks as today, but against the band model.

### S2 — The price a buyer sees is the price they're charged

Between the join sheet and a confirmed payment, the tier can move, and a
MoMo approval or bank transfer can take minutes to hours.

- [ ] Snapshot the tier and unit price at order creation, together with
      `price_held_until` (e.g. 30 minutes for MoMo and card, the transfer
      expiry for bank transfer).
- [ ] A payment confirmed after the hold is honoured at the held price.
      The screens then never show a price that wasn't charged.
- [ ] Under D1 this hold matters less, but keep it: it's what makes
      "Tier 2 held for …" true.

### S3 — The server computes every amount (no buyer-supplied delivery fee)

`CheckoutRequest.delivery_fee` is accepted **from the browser** (default
0), so a buyer can send `"0"`. Delivery fees already exist as settings
(`money.delivery_fee_accra` 80, `delivery_fee_other` 150) but aren't wired.

- [ ] Ignore or reject `delivery_fee` on checkout. Compute it from the
      address's region (or `address.delivery_fee` when staff set one).
- [ ] `POST shop/checkout/quote/`
      `{campaign_id, quantity, address_id? | region?, use_wallet?}` →
      `{tier: {id, label, unit_price_ghs}, subtotal, delivery_fee,
      duty_note: "included", vat_included, wallet_applied, total,
      price_held_until, units_to_moq}`. Public (region only) or signed in.
  - The join sheet and the checkout summary both render **only** this
    quote, so what's shown and what's charged come from one place.
  - Checkout re-computes, and rejects with `409 quote_changed` (plus the
    new quote) if anything moved.

### S4 — In-app MoMo prompt: the Paystack Charge API

"Approve on your phone · Enter your MoMo PIN · Prompt expires in 2:41 ·
Resend prompt · Use a different method" is Paystack's Charge API
(`/charge` with `mobile_money: {phone, provider}`). Today's
`channel: mobile_money` returns an `authorization_url`, a Paystack-hosted
redirect, which isn't this screen.

- [ ] Checkout (or S5's pay endpoint) with
      `{method: "momo", phone, provider: "mtn" | "vod" | "atl"}` calls
      Paystack `/charge` and returns
      `{payment: {reference, status: "pay_offline" | "send_otp" | "success"
      | "failed", display_text, expires_at}}`.
  - `vod` is Telecel. `atl` is AirtelTigo, which the design leaves out
    (see S17).
- [ ] `GET shop/payments/{reference}/` → `{status: "pending" | "success"
      | "failed" | "abandoned", failure_reason, order_id}`. The prompt
      screen polls this every 3 seconds.
  - While still pending, the server also calls Paystack **verify**, so a
    slow webhook doesn't leave the buyer waiting.
- [ ] `POST shop/payments/{reference}/otp/` `{otp}` → Paystack
      `submit_otp`. Some Ghana numbers come back `send_otp` instead of
      `pay_offline`; without this they're stuck.
- [ ] "Resend prompt" means a new charge attempt on the **same order**
      (S5), not a new order.
- [ ] Map the phone to its network automatically:
  - MTN: 024, 054, 055, 059, 025, 053
  - Telecel: 020, 050
  - AirtelTigo: 026, 056, 027, 057
  - Ported numbers can be wrong, so the picker stays editable.

### S5 — Pay again on an existing order; saved cards

The Idempotency-Key replays the *first* checkout response, so there's no
way to retry a failed prompt or "Use a different method" without creating
another order.

- [ ] `POST shop/orders/{id}/pay/`
      `{method: "momo" | "card" | "saved_card" | "transfer", phone?,
      provider?, authorization_id?}`.
  - Only while the order is unpaid and its price hold is valid.
  - Cancels the previous pending attempt, and returns S4's payment object
    (or `access_code` for card).
- [ ] **Card:** return the `access_code` for Paystack's inline popup, so
      the buyer never leaves the page. The redirect stays as a fallback.
- [ ] **Saved cards** ("Visa · 4291 · Exp 04/28"): store Paystack's
      reusable authorisations per buyer.
  - `GET shop/payment-methods/` → `[{id, brand, last4, exp_month,
    exp_year}]`, plus `DELETE`.
  - Pay with `charge_authorization`. Never return the authorisation code
    to the browser.
- [ ] **Confirm, or add, the webhook safety checks** on `charge.success`:
      the amount (in pesewas) and currency must equal the order total,
      and the reference must belong to that order, before it's confirmed.
      This is the usual Paystack integration hole.

### S6 — Product requests that actually progress

"My requests" shows **Sourcing · 15 people asking**, **Group buy open ·
Join pre-order**, **No supplier yet**. Today a request is created as
`open` and nothing can change it; the docs list "no endpoint to change a
product request's status" as a known gap. "Request received" also needs
"14 other people have asked for this" and "Typical time to open 2–3 weeks".

- [ ] Staff: `PATCH engagement/product-requests/{id}/` for `status`, and
      a way to **group** duplicate requests into one demand entry (a
      staff merge is simplest; fuzzy matching can come later).
- [ ] The buyer's request adds:
  - `people_asking` (the group's size);
  - `status: sourcing | no_supplier | open | closed`, the words buyers
    see;
  - `campaign: {id, code, unit_price_ghs, opened_at} | null` once seeded;
  - `expires_at`, since "Requests are kept for 90 days" needs a job that
    enforces it.
- [ ] **Photo upload for buyers:** `uploads/sign/` is staff-only. Add
      `POST shop/uploads/sign/` (folder `requests`, size/type limits,
      rate-limited) for "Attach a photo".
- [ ] The search screen promises "Five requests for the same item starts
      a campaign". Either make that a rule (auto-flag to staff at 5), or
      the copy changes (D4).

---

## P2

### S7 — Shop campaign fields the cards and detail page need

Add to the shop campaign:

- **`current_tier_id` and tier `state`** (S1).
- **`retail_price_ghs`** (the product's `local_retail_ref`), for "~~5,600~~
  · you save 1,350 per unit". It's a public comparison price, not a cost.
- **`buyers_count`** ("41 buyers", "143 joined").
- **`published_at`** ("Just launched") and **`target_met_at`** ("MOQ
  reached on 12 Sep").
- **`estimated_delivery: {from, to}`** ("Est. delivery 28 Oct – 8 Nov",
  "~24 Oct delivery"), from the deadline, supplier lead time and transit.
- **`closed_at`, `failure_reason_public`** and **`relaunch_interest`** for
  the "Closed · Missed MOQ on 8 Sep · Notify me" cards (S8).
- Optional: **`is_saved`** for signed-in buyers. The frontend can use
  `saved/` meanwhile.

### S8 — Browse, search and facets

**Filters on `shop/campaigns/`:**

- `status_group=near_moq` (progress ≥ 80%), `closing_24h`,
  `target_met`, `just_launched` (published in the last 72h).
- `price_min` / `price_max`, on the current tier price.
- `delivery_within_days=28 | 56`, using `estimated_delivery.to`.
- `category` includes subcategories ("Kitchen appliances 9" counts its air
  fryers and blenders).

**Sort:** `closest_to_moq` (fewest units to go, then deadline), plus
`relevance` when searching.

**Search:** match the product title, category name and spec values, not
just the campaign title. A search for "laptop" should find "Lenovo IdeaPad
3".

**Closed campaigns in search:** include `failed` campaigns from the last
~30 days (`include_closed=true`). Their "Notify me" uses the existing
`restock/` with `campaign`.

**Counts:** `GET shop/campaigns/facets/` (same filters) →
`{total, status_groups: {near_moq: 7, closing_24h: 5, target_met: 9,
just_launched: 3}, categories: {id: n}, price: {min, max}}`. Each count is
computed **with every other active filter but not its own**, the standard
faceting rule. That's what makes "Clear 'Under ₵4,000' to see 3 more
laptop campaigns" and the "All 24 · Closing soon 5 · Near MOQ 7" tabs
possible.

### S9 — Buyers tab

- [ ] `GET shop/campaigns/{id}/buyers/` →
      `[{display_name: "Ama K.", units, joined_at, region?}]`, newest
      first.
- **Privacy:** first name plus last initial only, and add a
      `show_in_buyer_lists` preference (default on, changeable).

### S10 — Fulfilment timeline on target-met campaigns

"MOQ reached 12 Sep → PO issued 12 Sep → In production est. 26 Sep →
Customs, Tema est. 14 Oct → Delivered est. 24 Oct".

- [ ] Shop campaign adds `timeline: [{stage, label, date, estimated:
      bool, state: "done" | "current" | "upcoming"}]`, built from the
      campaign's PO and shipment stages and estimates, which already exist
      staff-side.
- See D2 about the supplier name.

### S11 — What the confirmation and "Track this order" need

Add to the buyer's order:

- `payment: {status, method, provider ("MTN MoMo"), masked_number or
  card_last4, reference (the network receipt), paid_at}`.
- `ship_to_summary` ("Ashaley Botwe, Accra") and `estimated_delivery`.
- `campaign_progress: {committed_units, moq_target, deadline}`, for
  "80 / 100 · 20 units to go" right after paying.
- `can_cancel_until` ("You can cancel free until the deadline").

### S12 — Bank transfer (see D3)

**If Paystack Pay with Transfer (recommended):**
- `method: "transfer"` on S5 returns `{bank, account_name,
  account_number, amount, expires_at}` from Paystack's temporary account.
- Confirmation arrives by webhook like any other payment: no receipt
  upload, no staff check.
- Paystack has to enable it for your Ghana account.

**If the manual flow in the design is kept:**
- `money.held_account` bank details served publicly.
- Buyer upload signing (S6) for the receipt.
- `POST shop/orders/{id}/transfer-proof/ {proof_url}`.
- A staff queue to confirm transfers; `record-payment` exists, but there's
  no list of waiting receipts.
- The `bank_transfer_hold_hours` setting wired up.

### S13 — "While you wait" and upcoming campaigns

The request screen suggests similar live campaigns and one that "opens
Friday".

- [ ] Similar live campaigns: use search by category (S8), with no new
      endpoint.
- [ ] "Opens Friday" needs **scheduled publishing** (`publish_at`) and a
      public `status=upcoming`. **P3**: leave it out until then.

### S17 — AirtelTigo Money

Paystack supports `atl`, and refund payouts already go to AT Money
numbers, but the payment designs only offer MTN and Telecel. Recommend
adding AirtelTigo to the method list, since it's free once S4 exists.

---

## P3

- **S14 — Freshness.** Campaign lists and details should be cacheable for
  ~15 seconds with an `ETag`. Countdowns ("14:22:07") should use the
  server's clock: the frontend reads the `Date` header to correct for
  wrong phone clocks, so no backend change is needed.
- **S15 — Unread badge.** The feed header's bell shows "3". Customer
  notifications have no read state: add `read_at`,
  `GET shop/notifications/unread-count/` and `POST …/read-all/`.
- **S16 — Sharing.** Buyers share campaigns by WhatsApp. The frontend
  builds the share link and preview image itself, so no backend change is
  needed.

---

## Decisions needed (D1–D4)

**D1 — Do earlier buyers pay more than later ones?** Tiers get *cheaper*
as volume grows (4,600 → 4,250 → 3,950), and the join sheet says "you keep
this price — tier changes don't affect you". Read literally, a buyer who
joins at unit 40 pays ₵4,600, and one who joins at unit 101 pays ₵3,950.
That gives everyone a reason to **wait instead of joining**, which works
against reaching the MOQ. The common group-buy rule is **everyone pays
the best tier the campaign reaches**, with the difference refunded (wallet
or MoMo) when the PO is issued. That rewards sharing ("22 more units
unlock the order" becomes a reason for *everyone* to recruit). It needs a
refund-difference step at PO issue, and it changes the copy on the join
sheet, detail page and confirmation.

**D2 — Show the supplier publicly?** The target-met banner names the
supplier ("PO-0488 issued to Guangzhou Hometek"). The shop API
deliberately leaves out supplier fields. Naming the supplier lets buyers
and competitors go around you. Recommend: "Supplier order placed on
12 Sep" with no name and no PO code.

**D3 — Bank transfer: Paystack Pay with Transfer, or the manual flow in
the design?** Recommend Paystack: confirmed automatically, and no receipt
photos or staff checking. The screen stays almost the same (bank, account
number, exact amount, expiry); only the "Upload proof" box goes away.

**D4 — "Five requests for the same item starts a campaign."** Make it a
backend rule (S6), or soften the copy to "Enough requests for the same
item gets it sourced".

---

## Design notes (frontend will handle)

- **Alternatives:** the designs include two versions of the home-feed card
  (A: image-first; B: compact with a big unit count) and two of the mobile
  campaign detail (A: navy summary header; B: image-first). One of each
  needs choosing. The browse and search screens already use the compact
  card.
- **Bank-transfer copy.** "The tier may move on" only worries a buyer if
  prices go *up*. They go down, so under either D1 answer the real risk of
  a slow transfer is the deadline, not the tier.
- **No backend needed:**
  - countdown clock correction from the `Date` header;
  - WhatsApp share links and preview images;
  - the stepper (Quantity → Pay → Done);
  - the 16 Ghana regions list;
  - motion: the progress bar fills in, the join sheet slides up, counts
    animate — all respecting "reduce motion".
