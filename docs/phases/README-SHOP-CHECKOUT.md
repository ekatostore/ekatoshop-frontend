# Storefront & checkout

The customer storefront and payment flow from the 20 designs: home feed, category browse, search and filters, campaign detail (before MOQ and target met), the join sheet, checkout, Mobile Money and card payment, order confirmation, product requests and "My requests". Wired to the backend's 28 Sep 2026 changes (S1–S12, S14, S15, S17 in `docs/API-GAPS-SHOP-CHECKOUT.md`).

## Decisions

| Question | Decision |
|---|---|
| When a cheaper tier unlocks, what do earlier buyers pay? | **They keep the price they joined at.** Tiers are campaign-wide bands on committed units; whoever joins in a band pays that band's price. No partial refunds. |
| Bank transfer | Paystack only: MTN MoMo, Telecel Cash, AirtelTigo Money, card, saved cards — plus Paystack **Pay with Transfer** behind `NEXT_PUBLIC_PAY_WITH_TRANSFER` (off until Paystack enables it). |
| Mobile layouts | **Feed card B** (compact rows: more campaigns per screen, less data, same card as browse and search) and **detail B** (image-first, "Join pre-order" bar always on screen, same structure as desktop). |
| Target-met banner | Says "supplier order placed" — never the supplier's name or PO number. |
| Product requests | No "five requests starts a campaign" promise. |

## Screens

| Route | Design | Notes |
|---|---|---|
| `/` | Home feed (desktop), card anatomy B (phone) | Phone: navy header with "open commitments / held for you" (signed in) and tabs All · Near MOQ · Closing soon · New. Desktop: filter sidebar + sort + grid. |
| `/browse?category=` | Category browse | Includes subcategories. Sidebar tree with counts; phone chips for siblings/children. |
| `/search?q=` | Search & filters | Price slider, status, category; active-filter chips; "Clear 'Under ₵4,000' to see N more"; "Can't find it?" → request. |
| `/campaigns/[id]` | Detail B (phone), desktop before-MOQ and target-met | Tier rows, live countdown, tabs (spec sheet, delivery & duty, buyers, refund policy). `?join=1` opens the join sheet directly (from card "Join pre-order" buttons). Closed campaigns show "Notify me". |
| join sheet | Join pre-order sheet | Bottom sheet on phones (drag down to close), dialog on desktop. |
| `/checkout?campaign=&qty=` | Checkout desktop + mobile | Tier is the campaign's *current band* — never picked here. Saves the address on first checkout. |
| MoMo prompt | Payment states — MoMo | "Approve on your phone", expiry countdown, resend, OTP entry, "use a different method". |
| `/orders/[id]/confirmed` | Order confirmation | Count ticks from the old total to the new one; the buyer's units glow on the bar. Shows "Confirming…" and re-checks until the webhook marks it paid. |
| `/requests/new` | Request a product A → B | One component; "Request received" is instant. "While you wait" suggests matching live campaigns. |
| `/requests` | My requests | Tabs Requests · Notify me. Now requires sign-in. |
| `/how-it-works` | (header link) | Short, accurate explainer. |

Shared: new header (Live campaigns · Categories · How it works · My orders, search, bell, avatar) and phone tab bar (Feed · Browse · Orders · Account; hidden on detail, checkout, confirmation and the request form). Pages fade in on navigation.

## Wired to the backend (28 Sep 2026 drop)

**Checkout** sends where to deliver and how to pay — never amounts:
`{campaign_id, quantity, tier_id (check only), method, phone?, provider?, authorization_id?, address_id | region, ship_to, expected_total}`. The totals on screen come from `POST shop/checkout/quote/` (fetched with the page, re-fetched when the delivery region changes); the local estimate only shows if the quote call fails. Raw calls for now — switch to the typed client after `api:sync`.

**Every 409 has one plain next step** (`src/features/checkout/checkout-flow.ts`, tested):

| Response | What the buyer sees |
|---|---|
| `tier_changed` | "The group moved to Tier 3 · GHS 3,950 per unit while you were checking out. Check the new total and pay again." Re-quotes; fresh idempotency key. |
| `quote_changed` | "Your total changed to GHS 8,650…" with the new quote on screen. |
| `price_hold_expired` | "Your price hold ran out, so nothing was charged…" Drops the old order; the next Pay creates a new one. |
| `order_not_payable` | Sent to the order page. |
| `400 delivery_required` | Opens the address form. |

**Payment screens** follow the response: `charge_status` `pay_offline` → "Approve on your phone" (polls `shop/payments/{ref}/` every 3 s); `send_otp` → code entry; card → Paystack inline popup (`access_code`), redirect only if the script can't load; saved card → "Confirming your card payment"; transfer → account details with copy buttons and expiry. "Resend prompt" and "use a different method" call `shop/orders/{id}/pay/` on the same order.

**Bank transfer is off by default.** Set `NEXT_PUBLIC_PAY_WITH_TRANSFER=on` once Paystack has enabled Pay with Transfer on the Ghana account — until then every attempt would fail with Paystack's message.

**Campaign data now shown:** server tier states, retail price and savings, buyers count and list (with region and "2h ago"), estimated delivery, fulfilment timeline, "MOQ reached on…", public failure reason and relaunch interest on closed campaigns.

**Browse and search** still filter in the app over the full catalogue (cached 15 s), now fetched with `include_closed=true`: closed campaigns appear in search only, last. Search also matches campaign codes; the "Delivery window" filter uses `estimated_delivery`. The server's S8 filters and `shop/campaigns/facets/` produce the same results; switch `fetchCatalog()` to them when the catalogue outgrows ~200 campaigns (the app-side version keeps every count consistent on one screen with no extra requests).

**Orders:** confirmation and order pages show "Paid with MTN Mobile Money · 024 551 7788" / "Card •••• 4242", the payment reference, and "Cancel free until …" (`can_cancel_until`; the cancel button hides after it).

**Requests:** buyer statuses (Sourcing · Group buy open · No supplier yet · Closed), people asking, linked campaign → "Join pre-order", "Kept until …" (90 days), and photo upload (signed by `shop/uploads/sign/`, images ≤ 5 MB checked before upload, sent as `photo_url`).

**Notifications:** unread badge on the bell (header and phone home), unread items highlighted, "Mark all as read".

## Still assumed — confirm after `api:sync`

- Request photo field name `photo_url` on `POST shop/product-requests/`.
- `shop/notifications/unread-count/` returns `{count}` (also accepts `{unread}`, `{unread_count}` or a bare number).
- `shop/uploads/sign/` takes an empty body and returns the same signature shape as the staff signer.
- Payment failure text read from `display_text`, then `failure_reason`, then `gateway_response`.

## Motion

Transform/opacity only; the global reduce-motion rule makes all of it instant for people who ask for less motion. Progress bars fill in, lists rise in with a small stagger, the current tier glows once, sheets slide up, checks pop, the confirmation count ticks up, page changes fade.

## Removed (unused after this work)

`src/features/shop/format.ts` and ten old components in `src/features/shop/components/`: `campaign-card`, `campaign-grid`, `campaign-rail`, `browse-controls`, `shop-search`, `deadline-badge`, `campaign-progress`, `campaign-purchase`, `image-gallery`, `coming-soon`. The patch deletes them; if you copy files from the zip instead, delete these by hand.

## Tests

`campaign-math.test.ts` (tier bands at every boundary, colours, badges, quotes, MoMo prefixes), `catalog.test.ts` (search, facets, "see N more", subcategory roll-up, sort, URLs, closed campaigns, delivery window) and `checkout-flow.test.ts` (quote parsing, every 409, next payment screen, receipt line) — 24 tests, passing in Accra, Auckland and New York time.
