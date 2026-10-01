# API gaps — Account, orders, tracking, receipts & notifications

Cross-reference of the 19 designs (account desktop + mobile, addresses & payment, add delivery address, delete address, add payment method, my orders desktop + mobile, order detail desktop / mobile / failed, cancel pre-order + cancelled state, shipment tracking desktop + mobile, receipt, notifications desktop + mobile, share sheet) against `openapi/ekatostore.json` plus the 28 Sep 2026 backend drop (S1–S17).

Numbers are `A1…` to avoid clashing with the S-numbers of `API-GAPS-SHOP-CHECKOUT.md`.

> **Status (28 Sep 2026): A1–A16 delivered and wired, including paying a delivery-fee difference online (A11) and split refunds.** Still open: the accountant's review of the VAT/levy lines and E-VAT position (A12).

## Decisions (28 Sep 2026)

| # | Question | Decision |
|---|---|---|
| D5 | Where do refunds go? | **Always back to the method that paid** (card → card, MoMo → the paying number). No buyer-editable payout number, no "refund default" flag. The legacy `momo_payout_number` should not steer refunds. |
| D6 | Supplier on order screens? | **Hidden** (keeps D2). No supplier name, no PO number, no factory city — "Ordered from supplier · 27 Aug", "Left the factory · China". Shipment references shown to buyers should be **our** shipment code, not the carrier's bill of lading (a BL lookup reveals the shipper). |
| D7 | Proving a MoMo number is theirs | **₵1 prompt, refunded straight away** (as designed), through the S4 Charge API. |

## Summary

| # | Gap | Priority | Blocks |
|---|---|---|---|
| A1 | Notification **feed** (today's rows are per-channel delivery logs) | P1 | Notifications desktop + mobile, bell count accuracy |
| A2 | Order detail: timeline, events, refund, shipment, ship-to, campaign | P1 | Order detail ×3, cancelled state |
| A3 | Orders list: tab groups + counts, row fields | P1 | My orders desktop + mobile |
| A4 | Buyer refund: destination, reason | P1 | Failed order, cancelled state, "Refunds" |
| A5 | Tracking: stage list with places & estimates, updates, note | P1 | Shipment tracking ×2 |
| A6 | Edit profile (name, email, language); change phone | P1 | Account → Profile |
| A7 | Notification preferences per topic | P1 | Account mobile "Notify me about" |
| A8 | Payment & payout: saved MoMo wallets, add card, payout number, defaults | P1 | Add payment method, Payment & payout |
| A9 | Cancel preview facts + race-safe cancel | P2 | Cancel sheet |
| A10 | Addresses: recipient, notes, in-use check, fee preview, towns | P2 | Add / delete address |
| A11 | Change an order's address before dispatch | P2 | "Change before dispatch" |
| A12 | Receipt JSON, PDF, email — and a VAT/GRA question | P2 | Receipt, "Download receipt" |
| A13 | Account summary counts + "saved so far" | P2 | Account mobile header, My orders header |
| A14 | Saved campaigns with campaign data | P2 | Notifications desktop sidebar, Saved |
| A15 | Referral links, credit rule, joined count | P2 | Share sheet, referral card |
| A16 | Mark one notification read | P3 | Tapping an update |

---

## P1

### A1 — Notification feed

**Today:** `GET shop/notifications/` returns `CustomerNotification {channel: sms|push|whatsapp|email, subject, body, status: queued|sent|failed|skipped, sent_at}` — one row per *delivery attempt*. An update sent by SMS and WhatsApp appears twice; failed and skipped sends appear too; nothing says what the update is about. S15 added `read_at` and the unread count on the same rows.

**Designs need:** one row per event, coloured by kind (green target reached, amber closing / units left, blue shipping, red refund, grey new campaign), a filter (All · My orders · Campaigns · Refunds), relative time, a tap target, "Mark all read", and an accurate unread badge.

**Proposed:**
```
GET shop/notifications/?category=orders|campaigns|refunds&page=
→ { results: [{
     id, kind, category, title, body, created_at, read_at,
     link: { type: "order" | "campaign" | "refund", id } | null
   }], next }
```
- `kind`: `moq_reached`, `units_left`, `closing_soon`, `shipment_update`, `delivered`, `refund_queued`, `refund_completed`, `campaign_failed`, `new_campaign`, `account`.
- One feed item per event, written when the event happens (whatever channels it's also sent on). Delivery logs stay a staff concern.
- `unread-count` and `read-all` (S15) should count and mark **feed items**.
- Keep 90 days.

### A2 — Order detail

**Today:** `CustomerOrder` = code, campaign ids/title, tier label, quantity, prices, status (`awaiting_moq|ordered|in_transit|delivered|cancelled`), escrow state, plus S11 (`payment`, `ship_to_summary`, `estimated_delivery`, `campaign_progress`, `can_cancel_until`, `price_held_until`).

**Designs need** (detail view):

| Field | Used for |
|---|---|
| `status_label` | "In transit · customs", "Campaign failed · refund pending" |
| `timeline: [{stage, label, date, estimated, state: done\|current\|upcoming\|failed, detail}]` | Order timeline (desktop bar, mobile vertical): "Joined 14 Aug · 61 of 150 units at the time", "MOQ reached — 152 / 150 · 26 Aug, 18:40", "Shipped — clearing customs · Tema Port since 13 Sep" |
| `status_note` | The blue note: "Duty paid 14 Sep. Batch of 152 units clears Tema…" (ops-written, buyer-safe) |
| `events: [{at, text, reference}]` | Event log table |
| `ship_to: {name, phone, line1, area, city, region}` | "Delivering to" (the summary string isn't enough to lay out three lines) |
| `campaign_summary: {id, code, image_url, moq_target, committed_units, deadline, status, closed_at, current_tier: {label, unit_price_ghs}, units_to_next_tier}` (not `campaign`, which is already the id) | Thumbnail, progress, "The campaign is still open… Rejoin at Tier 2" |
| `shipment: {code, stage_label}` | "BL-77213" chip, "View shipment tracking" |
| `refund` (see A4) | Failed / cancelled states |
| `cancelled_at`, `cancelled_by: buyer\|campaign_failed\|staff`, `cancel_reason` | "Cancelled by you 15 Sep 09:47" vs "Cancelled — MOQ missed" |

**Supplier (D6).** The designs show "Purchase order sent to Nantong Textile Co", "PO-0461" and "Nantong, China". Buyers never see these: timeline labels say "Ordered from supplier", events carry only buyer-safe text, and `reference` is our order / payment / shipment / refund code — never a PO number or the carrier's BL.

### A3 — Orders list

**Needs:**
- `GET shop/orders/?group=open|in_transit|completed|refunds` with counts for the tabs (in A13's summary, or `GET shop/orders/counts/`).
  - Proposed grouping: **open** = awaiting MOQ or ordered, not shipped; **in_transit** = shipped; **completed** = delivered; **refunds** = cancelled or failed, with a refund of any status.
- Row fields: `status_label`, `image_url`, `campaign_progress {committed, target, deadline}`, `shipment.code`, `estimated_delivery`, `refund {status, expected_by}`, `can_cancel_until`.
- Header: "₵13,820 held across 3 open campaigns" — `funds_held_ghs` and `open_commitments` already exist in `shop/me/summary/`.

### A4 — Buyer refunds

**Today:** `CustomerRefund` has code, amount, status (`queued|processing|completed|failed`), `sla_due_at`, `completed_at`, `can_take_store_credit`. The staff `Refund` already has `destination_method`, `destination_provider`, `destination_masked`.

**Add to the buyer view:** `destination_method`, `destination_provider`, `destination_masked` ("₵8,580 is heading back to MTN MoMo 024 551 7788"), `reason: buyer_cancelled | campaign_failed | staff`, and the order's `refund` object (A2) with the same fields.

### A5 — Shipment tracking

**Today:** `OrderTrackingResponse {shipment_code, mode, route, stage, eta, exception, events: [{to_stage, stage_date, new_eta}], detail}`.

**Designs need:**
```
{ shipment_code, batch_units, last_update_at,
  delivery_estimate: {from, to},
  stages: [{key: factory|sea|customs|warehouse|delivered, label, place, date, estimated, state}],
  updates: [{at, text}],
  buyer_note,          // "Duty and clearing were included… driver calls before arriving"
  delay_note }         // "Delays at customs are common in September…"
```
`place` examples from the design: "Shanghai → Tema", "Spintex", "Ashaley Botwe". The factory stage shows the country only ("China") — D6.

### A6 — Profile

**Today:** `GET auth/customer/me/` only. It has `email`, `language`, `preferred_channel` — but no way to change anything.

**Needs:**
- `PATCH auth/customer/me/ {full_name?, email?, language?}`. A new email becomes unverified and sends the verification link (already built).
- **Changing phone** — the login identity:
  1. `POST auth/customer/change-phone/ {phone}` → sends a code to the new number.
  2. `POST …/change-phone/verify/ {code}` → switches the number and revokes other sessions.
- `languages` list in `shop/config/`.

### A7 — Notification preferences

**Needs:** `GET/PATCH shop/me/notification-prefs/ {moq_reached, shipping_updates, closing_soon, marketing_whatsapp}`. Payment, refund and security messages stay always-on and aren't listed. `marketing_whatsapp` must be the same flag sign-up sets (`marketing_whatsapp_opt_in`).

### A8 — Payment & payout

**Today:** S5 lists and deletes saved **cards** only; a card is saved after a real payment. Sign-up stores `momo_payout_number`, but it isn't exposed or editable. Finance already has `approve-number` for refunds going to a different number.

**Designs need:** saved MoMo wallets next to cards, "Refund default" / "default · refunds come here", "+ Add method" for MoMo and cards, "Change payout number".

**Proposed:**
```
GET    shop/payment-methods/     → [{id, type: momo|card, provider|brand, masked|last4, exp_month?, exp_year?, account_name?, is_default}]
POST   shop/payment-methods/momo/ {phone, provider, account_name}
       → {method_id, payment: {reference, status, charge_status, display_text, expires_at}}   // ₵1 charge (D7)
       GET shop/payments/{reference}/ (S4) → success: method saved as verified, ₵1 refunded automatically
POST   shop/payment-methods/card/ → {access_code, reference}   // ₵1 authorisation in Paystack's popup, refunded; card saved from the webhook
PATCH  shop/payment-methods/{id}/ {is_default}
DELETE shop/payment-methods/{id}/   (exists for cards)
```
- **Name check:** the design asks for "Name on the account". Compare it with Paystack's Resolve Account Number result for Ghana mobile money and reject clear mismatches (`400 name_mismatch`), so a typo can't save somebody else's wallet.
- **₵1 refund:** it must be automatic and immediate (Paystack refund on success), and shown to the buyer as refunded. Failed or abandoned verifications save nothing.
- **Refunds (D5):** always to the paying method; the saved-method list has no refund flag.
- **Bank transfer** can't be a *saved* method (every transfer is a fresh one-off account), so it stays a checkout-time choice only.

---

## P2

### A9 — Cancel sheet

The cancel endpoint exists and its reasons match the design's four chips. The sheet also shows:
- **Refund amount:** the order total.
- **Destination:** A2 `payment`.
- **Timing:** "Back to MoMo within 3–5 working days". Add `cancel_refund_days: {min, max}` to `shop/config/` rather than hard-coding it.
- **Tier release note:** "Your Tier 2 price of ₵4,250 is released… 20 more units moves it". From A2 `campaign_summary.current_tier`, `units_to_next_tier`.

Race: if MOQ is reached while the sheet is open, cancel must fail cleanly with `409 cancel_closed` (and not refund an order that's being sent to the supplier).

### A10 — Addresses

| Needed | Today | Proposal |
|---|---|---|
| Full name (recipient), delivery notes | — | `recipient_name`, `notes` on the address |
| Area / landmark | `area` | keep |
| City / town picker | free text `city` | `GET shop/regions/ → [{region, towns: []}]` (free text still allowed) |
| "Delivery fee for this address ₵80 · Typical delivery 1–2 days after dispatch" *before saving* | fee only on a saved address | `GET shop/delivery-fee/?region=&town= → {fee, typical_days: {min, max}}` |
| "No open order is being delivered there, so nothing is affected" | — | `open_orders_count` on each address; `DELETE` with open orders → `409 address_in_use` (or allow, since orders keep a snapshot — say which) |
| "Make default" | `PATCH is_default` ✓ | — |

### A11 — Change address before dispatch

**Needs:** `PATCH shop/orders/{id}/ship-to/ {address_id}`. Allowed until the order is handed to the last-mile driver; `409 already_dispatched` after that.

**Edge case — a different delivery fee.** Accra → Kumasi is ₵80 → ₵150. Proposed:
- **Same or lower fee:** allow, and credit any difference to the wallet.
- **Higher fee:** return `402 fee_difference {amount}` and take the difference through the S5 pay flow.

### A12 — Receipt

**Needs:**
- `GET shop/orders/{id}/receipt/ → {number, issued_at, seller: {name, address, tin}, billed_to, lines: [{description, campaign_code, tier, qty, unit, total}], delivery, vat: {rate, amount, included}, total, payment: {method, reference, paid_at}, notes}`
- `GET …/receipt.pdf`
- `POST …/receipt/email/` (requires a verified email)

⚠️ **Tax check before launch.** The design prints "VAT (15%, included) 101.74" (780 × 15/115). Ghana's VAT is charged alongside the NHIL and GETFund levies, and VAT-registered businesses must issue invoices through GRA's E-VAT system. Please have your accountant confirm the rate and levy lines, and whether this document should be the GRA E-VAT invoice or a plain "payment receipt" that references it. The frontend will print exactly what the endpoint returns — it won't calculate tax.

### A13 — Account summary

Extend `shop/me/summary/` with:
- `open_orders`, `in_transit`, `completed`, `refunds_pending`, `saved_count` (tab counts and the account links)
- `saved_vs_retail_ghs` — "Saved so far ₵6,240": the sum over paid orders of (retail − locked price) × quantity

### A14 — Saved campaigns

`SavedCampaign` has only the title. The sidebar needs price, progress, time left, and "Closed — notify me on relaunch". Embed the shop campaign card fields: `status`, `current price`, `committed_units`, `moq_target`, `deadline`, `image_url`, `closed_at`.

### A15 — Referrals

- **Attribution:** the share sheet promises "4 people joined through your links", but links carry no code today. The frontend will add `?ref=CODE` to every share link, remember it for 30 days, and pre-fill `referral_code` at sign-up (the field exists).
- **Please confirm the rule:** credit when the friend's *first order is paid* (not at sign-up)? Is it paid to the sharer, the friend, or both?
- **Config:** add `referral_credit_ghs` to `shop/config/`, for the "₵30 credit per successful referral" line.
- **Overview:** add `joined_count` to the referrals overview.
- **Spending the credit:** "applied to your next group buy" works through checkout's `use_wallet` (see frontend fixes).

## P3

### A16 — Mark one read
`POST shop/notifications/{id}/read/` when an update is tapped, so the badge drops without "Mark all read".

---

## Frontend fixes and deliberate differences

1. **Wallet credit at checkout (my regression).** The new checkout always sends `use_wallet: false`, so referral and refund credit can't be spent. Fix in this phase: a "Use ₵120 credit" switch, priced by the quote's `wallet_applied`.
2. **Brand:** the designs say "Ekatoshop"; screens use **Ekatostore**. The share message's link becomes `ekatostore.co/c/…`.
3. **Two desktop account layouts** (side-nav profile page vs "Addresses & payment" page): one account area with the side navigation, using the richer address rows (fee, pickup contact, make default, remove) from the second.
4. **Add payment method** drops the "Bank transfer · Confirmed manually, up to 2h" option — transfers are per-order Paystack accounts, not a saved method, and they confirm automatically.
5. **"Similar campaign running now"** on a failed order comes from the catalogue the app already has — no endpoint needed.

## Open questions

Answered — see Decisions (D5–D7). Referral rule confirmed by the backend: ₵30 to the sharer when the friend’s first order is paid. Still to confirm: the VAT/levy lines and E-VAT status (A12).
