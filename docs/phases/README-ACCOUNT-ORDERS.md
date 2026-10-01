# Phase: account, orders, tracking, receipt, notifications, share

Nineteen designs, built responsive (phone ↔ desktop) with the storefront's motion (rise-in cards, growing bars, glowing current step, popping checks). Backend contract: `docs/API-GAPS-ACCOUNT-ORDERS.md` (A1–A16). Every screen works on today's API and gets richer as each A-item lands; nothing shows invented data.

## Screens → routes

| Design | Route | Notes |
|---|---|---|
| My orders (desktop, mobile) | `/orders?tab=open\|in_transit\|completed\|refunds` | Held total, tab counts, live countdowns, stage bars for shipped orders, refund lines. Cancel from the row (desktop). |
| Cancel pre-order | sheet on `/orders` and `/orders/[id]` | Refund amount, back-to method, working-day window (config), tier-release note from the live campaign, optional reason chips. `409 cancel_closed` explained. |
| Order detail (desktop, mobile) | `/orders/[id]` | Desktop: segment timeline, event log, summary, delivering-to + "Change before dispatch". Phone: vertical status with "View shipment tracking". |
| Order detail — failed campaign | `/orders/[id]` (cancelled by campaign) | Red banner, refund timeline with "Expected by", similar live campaign, ask about refund. |
| Cancelled state | `/orders/[id]` (cancelled by buyer) | "Refund on the way", refund timeline, "campaign is still open → Rejoin at Tier N". |
| Shipment tracking (desktop, mobile) | `/orders/[id]/tracking` | Headline stage, five-stage bar, estimate, updates / journey, change address, "Something wrong?". Before shipping: an honest "tracking starts when your batch ships". |
| Receipt | `/orders/[id]/receipt` | Seller, billed-to, lines, delivery, VAT only if recorded, payment ref. Download PDF (A12, else print-to-PDF), Email (A12 only), Share. |
| Account (desktop, mobile) | `/account` (+ `/account/profile` on phones) | Desktop: side nav, profile form, addresses, payment. Phone: navy hub (held now, saved so far / credit), links with counts, addresses, methods ⋯, notify toggles, sign out. |
| Addresses, delete | `/account/addresses` | Make default, edit, remove (sheet). |
| Add delivery address | `/account/addresses/new`, `/account/addresses/[id]` | Fee for this address before saving (A10 preview, else the S3 default). |
| Add payment method | `/account/payments/new` | MoMo with ₵1 prompt, refunded (D7); card via Paystack popup with ₵1 check. |
| Notifications (desktop, mobile) | `/notifications?filter=` + `/account/notifications` (prefs) | Filters, dots, unread, mark all read, tap-through; desktop saved campaigns + referral credit. |
| Share sheet | campaign detail, order confirmation | Message, WA / SMS / Copy link / Flier, referral box; every link carries `?ref=`. |

Also: **refunds list** `/account/refunds`, **wallet credit at checkout** (switch, on by default when there's credit; "Place order" when credit covers it), **referral attribution** (proxy remembers `?ref=` for 30 days in an HTTP-only cookie; sign-up pre-fills it).

## Decisions

- **D5** Refunds always go back to the method that paid. No payout number, no "refund default"; the payment card says "Default".
- **D6** Supplier hidden: no supplier name, PO or factory city ("Ordered from supplier", "Left the factory · China"). Buyers see our shipment code, not the carrier's BL.
- **D7** New MoMo numbers are proven with a ₵1 prompt, refunded straight away.

## Wired to the backend drop of 28 Sep 2026 (A1–A16)

Every screen now reads and writes the delivered endpoints:

- **Feed:** `shop/notifications/?category=` items with `kind`, `link` and `read_at`. Mark one read, mark all read, and the unread badge all work on feed items.
- **Orders:** `?group=` plus `orders/counts/`. Detail uses `timeline`, `events`, `status_note`, `ship_to`, `campaign_card` and `refund`, normalised on read: `campaign_card` becomes `campaign_summary`, timeline `stage` becomes `key`, and `expected_by` becomes the refund due date.
- **Tracking:** `stages` with `place`, `updates`, `buyer_note`, `delay_note`, `batch_units` and `delivery_estimate`.
- **Profile:** name, email and language, plus **phone change** (a code to the new number; other devices signed out; 409 `phone_exists` explained). Notification preferences.
- **Payment methods:** MoMo is proven with ₵1 through `payment-methods/momo/`, polled at `payment-methods/verifications/{ref}/`, with `…/otp/`. Cards use the ₵1 popup and wait for the webhook to confirm the save. Make default and remove work.
- **Checkout:** saved MoMo wallets are payable (`method: "momo"` + `authorization_id`). **Fixed:** the saved-cards list now filters out wallets, which would otherwise have shown as a garbled card and been charged as one.
- **Addresses:** recipient and notes fields, regions with town suggestions, and the fee preview by region.
- **Change address (A11, completed by the second 28 Sep drop):** the sheet shows the fee difference before the buyer confirms.
  - **Cheaper:** the difference goes to credit, confirmed in a toast from `wallet_credited`.
  - **Pricier, covered by credit:** applied at once, with `use_wallet` controlled by a "Use my ₵X credit" switch; the toast uses `wallet_used`.
  - **Pricier, not covered:** `402 fee_difference` opens a **Pay the difference** step. It shows the difference, the credit used and the amount to pay, counts down the 30-minute hold, and offers MoMo or card from `pay_with`. It calls `POST shop/orders/{id}/pay/ {purpose: "delivery"}`, then the MoMo prompt or code, or the card popup, and polls `shop/payments/{ref}/`. The address switches on success.
  - **Expired hold** (client countdown or `409 no_pending_change`): the buyer goes back to choosing, with an explanation. `409 already_dispatched` is still explained.
- **Cancel sheet:** when an order reports `wallet_applied`, the refund is split: that part goes "back to your credit, now" and the rest to the paying method. Credit used for a pricier address is returned to the wallet on cancel.
- **Staff:** transfer rows for split refunds read **"Refund · part"**, whether sent as `purpose: split_refund` or a `split_refund` flag, and card reversals show "card". The "run the queued-refund batch" dialog now says refunds go back to the payments that paid, split across them if needed, with a MoMo transfer as the fallback.
- **Receipt:** JSON read tolerantly, with **"Payment receipt — not a GRA VAT invoice"** as the heading. The PDF is served through `/orders/{id}/receipt/download`, a server route that tries `receipt.pdf` with and without the trailing slash the `/api/v1` proxy always adds. Email needs a confirmed email; otherwise the button leads to the profile.
- **Summary and saved campaigns:** summary counts and saved `campaign_card`s (the catalogue lookup remains only for rows without one).
- **Referrals:** `joined_count` and the config's `referral_credit_ghs`.

Earlier fallbacks remain only as safety nets: a counts failure groups locally, an unreadable receipt is built from the order, and missing preferences show a note.

### Shapes assumed — confirm with `bun run api:sync`

These weren't spelled out in the backend notes, so they're read tolerantly:

- **`orders/counts/`:** `{open, in_transit, completed, refunds}`, optionally nested under `counts`.
- **Starting a verification:** `payment-methods/momo/` returns `{reference, status, charge_status, display_text}`, possibly nested under `verification` or `payment`. `payment-methods/card/` returns `{access_code, reference}`.
- **Polling a verification:** success is `status` `success`, `succeeded` or `verified`; failure is `failed`, `abandoned` or `expired`.
- **Receipt JSON:** number, lines or items, delivery, VAT or `vat_amount` + `vat_pct`, total, payment and notes, with common aliases.
- **`shop/regions/`:** `[{name, towns[]}]` or a list of names.
- **Buyer order `wallet_applied`:** the cancel split shows only if the order serializer includes it.
- **Split-refund parts:** labelled from either `purpose: "split_refund"` or a `split_refund: true` flag.

## Deliberate differences from the designs

- **No "Name on the account" field** when adding MoMo. The backend doesn't check it, so asking would be for show.
- **The receipt heading** follows the backend's legal title, not "RECEIPT".

Brand "Ekatostore" (not ekatoshop); no bank transfer as a saved method; "Refund default" → "Default" (D5); supplier/PO/factory city hidden (D6); operational promises in design copy ("driver calls before arriving", "delays common in September") shown only when the backend sends them; the receipt's "Warranty handled locally" isn't printed unless the backend sends it.

## Dates

All buyer-facing dates now format in **Ghana time** with fixed month names ("14 Sep"). Intl's en-GB now prints "Sept", and local-time formatting made deadlines differ between server and phone (and for buyers abroad). Bare dates ("2026-09-22") are calendar days. This also fixes the storefront screens from the previous phase.

## Tests

`order-view` (9) and `feed` (4) added; all suites pass in Africa/Accra, Pacific/Auckland and America/New_York (the one Auckland-only staff-account failure is pre-existing).

## Manual checks after `bun run build`

0. `bun run api:sync`, then re-run the type check; fix anything the real schema disagrees with (see "Shapes assumed").

1. Change a shipped-soon order to a pricier area with no credit: pay the difference by MoMo; the address, fee and total switch together. Let a hold expire: the sheet returns to choosing.
1. Orders: each tab; cancel an awaiting order (sheet → refund state); a failed-campaign order shows the red banner and similar campaign.
2. Tracking for a shipped order on phone and desktop; receipt → Download PDF (print dialog) and Share.
3. Account: edit profile, add/edit/remove an address (fee preview), make default; add a MoMo number (₵1 prompt) and a card.
4. Notifications: filters, tap-through, mark all read; share sheet from a campaign — the link ends `?ref=YOURCODE`; open it signed out and sign up — the code is pre-filled.
5. Checkout with wallet credit: switch on/off re-prices; fully covered shows "Place order".
