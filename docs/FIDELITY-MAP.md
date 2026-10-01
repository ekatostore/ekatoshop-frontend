# Wireframe → route fidelity map

Source of truth for screen composition: **`Ekatoshop Flow.dc.html`**, 73 steps
in flow order (admin first, then customer). Design tokens in
`src/styles/tokens.ts` already match the wireframe palette, type scale, radii
and control heights exactly — the remaining work is screen-level composition.

Status key: **built** = route exists and matches the wireframe ·
**partial** = route exists, composition still differs · **stub** =
`OpsPlaceholder` · **missing** = no route yet.

## Admin console — Ekatostore Ops

| # | Wireframe step | Route | Status |
|---|---|---|---|
| 01 | Staff sign in + 2FA | `/ops/login` | built |
| 02 | Password reset request | `/ops/forgot-password` | built |
| 03 | Set a new staff password | `/ops/reset` | built |
| 04 | Accept invite · session expired · no access | `/ops/invite/[token]`, `/ops/session-expired`, `/ops/no-access` | built |
| 05 | Campaign dashboard | `/ops` | partial — tile row (live / near-MOQ / closing / held / liability) and the campaign table still to land |
| 06 | Audit log + notification centre | `/ops/settings` (audit panel) | partial — no notification centre |
| 07 | Global search + schedule report | ⌘K in the console header | **built** — `features/search` + schedule-report dialog |
| 08 | Create / edit campaign | `/ops/campaigns/new`, `/ops/campaigns/[id]/edit` | built |
| 09 | Publish confirm → published | lifecycle-actions | partial — confirm dialog |
| 10 | Campaign detail — live | `/ops/campaigns/[id]` | built |
| 11 | Extend deadline + nudge composer | extend-deadline-dialog, nudge-composer | **built** — audience/body/schedule need API (API-GAPS §1, §3) |
| 12 | Participants in one campaign | `/ops/campaigns/[id]/participants` | **built** |
| 13 | Master order management | `/ops/orders` | **built** — redesigned to the screenshot |
| 14 | Admin order detail | `/ops/orders/[id]` | **built** — redesigned to the screenshot |
| 15 | Order actions — hold, edit qty, last mile | hold-order-dialog, edit-quantity-dialog, book-last-mile-dialog | **built** — qty change needs API |
| 16 | MOQ reached — confirm & issue PO | `/ops/campaigns/moq` (moq-actions) | **built** — PO preview needs API |
| 17 | Purchase order tracker | `/ops/fulfillment` (PO board + `?po=` detail panel) | built — design pass 2 |
| 18 | Manual PO + PO document | `/ops/fulfillment/purchase-orders/new`, `…/[id]/document` | built — design pass 2 (create + send are proposed endpoints) |
| 19 | Advance stage + confirm deposit | advance-stage-dialog, confirm-deposit-dialog | built — design pass 2 |
| 20 | Shipment & logistics tracker | `/ops/fulfillment?tab=shipments` (`?focus=`) | built — design pass 2 |
| 21 | Failed campaign queue | `/ops/campaigns/failed` | built — design pass 2 |
| 22 | Refund management | `/ops/money` (`?status=`) | built — design pass 2 |
| 23 | Refund batch payout + failed refund | refund-batch-dialog, failed-refund-dialog | built — design pass 2 |
| 24 | MoMo statement reconciliation | `/ops/ledger/reconciliations/[id]` | built — design pass 2 (accept/resolve are proposed endpoints) |
| 25 | Transaction ledger | `/ops/ledger?tab=journal` (`?date=`) | built — design pass 2 |
| 26 | Financial dashboard | `/ops/ledger` (`?month=`) | built — design pass 2 |
| 27 | Product catalog | `/ops/catalog` (search, category, supplier filters; bulk import) | built — design pass 3 |
| 28 | Product editor + category drawer | `/ops/catalog/products/[id]`, `/new`; drawer on categories | built — design pass 3 |
| 29 | Category management | `/ops/catalog?tab=categories` (drag / arrow reorder) | built — design pass 3 |
| 30 | Supplier directory | `/ops/catalog?tab=suppliers` (`&supplier=` panel) | built — design pass 3 |
| 31 | Supplier editor + admin-placed order | `/ops/catalog/suppliers/new`, `/[id]`; `/ops/customers/[id]/orders/new` | built — design pass 3 (order create is a proposed endpoint) |
| 32 | Customer CRM | `/ops/customers/[id]?tab=orders…` (sidebar layout) | built — design pass 3 |
| 33 | Customer profile | `/ops/customers/[id]` (Overview) | built — design pass 3 |
| 34 | Messaging manager | `/ops/messaging` (`?template=`; log at `?tab=log`) | built — design pass 3 |
| 35 | Analytics & reporting | `/ops/analytics?window=` | built — design pass 3 |
| 36 | Report drill-down — funnel | `/ops/analytics/[report]` (+ segment params) | built — design pass 3 |
| 37 | Admin user management | `/ops/settings/users` | built — design pass 4 |
| 38 | Invite staff + role permissions | invite dialog, `/ops/settings/roles/[id]` | built — design pass 4 |
| 39 | Import wizard + export dialog | catalog Bulk import (3 steps), master orders Export | built — design pass 4 |
| 40 | Settings | `/ops/settings` (Campaigns · Refunds · Money · Tax & duty · Notifications) | built — design pass 4 |
| 41 | Settings editors — duty, payment, translation | Tax & duty, Money, Refunds dialogs | built — design pass 4 |
| 42 | My account & security (admin) | `/ops/account` (+ My notifications, Sessions) | built — design pass 4 |

## Customer app — Ekatostore

| # | Wireframe step | Route | Status |
|---|---|---|---|
| 43 | Create account | `/signup` | built |
| 44 | Sign in — phone or email | `/login`, `/login/password` | built |
| 45 | Welcome + one-time code sign in | `/verify` | partial |
| 46 | Verify code — entered, wrong, locked | `/verify` | built |
| 47 | Forgot password — identify, code, new password | `/forgot-password` | built |
| 48 | Password updated + sessions | `/forgot-password` | partial — no session list |
| 49–51 | Home feed (card A / card B / desktop) | `/` | built |
| 52 | Category browse | `/browse` | built |
| 53 | Search, filters, no results | `/browse` | built |
| 54 | Request a product · sold-out follow-up | `/requests`, `/requests/new` | **built** — entered from an empty search |
| 55–58 | Campaign detail (A / B / desktop before & after MOQ) | `/campaigns/[id]` | built |
| 59 | Join pre-order sheet | campaign-purchase | built |
| 60–61 | Checkout mobile / desktop | `/checkout` | built |
| 62 | Payment states — MoMo PIN, transfer, failed | `/checkout/callback` | built |
| 63 | Order confirmation | `/checkout/callback` | built |
| 64 | Notifications, share sheet, saved | `/notifications`, `/saved`, share sheet on campaign detail | **built** |
| 65 | My orders — status list | `/orders` | built |
| 66 | Cancel pre-order + cancelled state | cancel-order | built |
| 67 | Order detail — happy path | `/orders/[id]` | built |
| 68 | Shipment tracking + receipt | tracking-panel | partial — no printable receipt |
| 69 | Order detail — failed, refund pending | `/orders/[id]` | built |
| 70 | Order detail — desktop | `/orders/[id]` | built |
| 71 | Account — addresses, payment, prefs | `/account` | built |
| 72 | Address & payment editors | `/account/addresses` | **built** |
| 73 | Help centre, support thread, update payout | `/support`, `/support/[id]`, `/secure/payout/[token]` | built |

## Latest pass — console design (07, 11–16, schedule report)

See `docs/phases/README-CONSOLE-DESIGN-PASS.md` for files and
`docs/API-GAPS.md` for the backend work these screens need.

## Changed in the previous pass

Six surfaces built (07, 36, 42, 54, 64, 72):

- `features/search/*` — grouped global search, ⌘K anywhere in the console,
  mounted in the console header.
- `features/analytics/*` + `/ops/analytics` and `/ops/analytics/[report]` —
  overview tiles that each open a funnel drill-down, plus the schedule-report
  dialog (frequency, day, time, recipients, PDF/CSV attachments).
- `features/staff-account/*` + `/ops/account` — profile, password, two-factor
  with backup-code regeneration, signed-in devices; linked from the staff
  avatar menu.
- `features/account/components/address-list.tsx` and `payment-methods.tsx` +
  `/account/addresses` — address add/edit/remove/make-default and payment
  methods with the ₵1 MoMo confirmation and payout-number switch.
- `features/shop/components/request-form.tsx` + `/requests`, `/requests/new` —
  request a product, reached from an empty search result.
- `features/shop/components/share-sheet.tsx` — editable share message,
  WhatsApp/SMS/copy-link/flier, referral credit; mounted beside Save on
  campaign detail (uses the native share sheet when the device has one).
- `lib/api/raw.ts` / `raw-server.ts` — thin JSON helpers for the endpoints
  these screens need that are not in the generated OpenAPI schema yet. Delete
  the usages after the next `bun run api:sync`.

Endpoints these screens expect (all fail soft — a missing endpoint shows the
placeholder or an empty list, never a crash):
`GET /ops/search/`, `GET /ops/reports/`, `GET /ops/reports/{slug}/`,
`POST /ops/reports/schedules/`, `GET|PATCH /ops/me/account/`,
`POST /ops/me/password/`, `POST /ops/me/2fa/backup-codes/`,
`GET|DELETE /ops/me/sessions/`, `GET|POST|PATCH|DELETE /shop/addresses/`,
`GET|POST|PATCH|DELETE /shop/payment-methods/`, `GET|POST /shop/requests/`.

Earlier in this project:

- `src/features/ops/nav.ts` — sidebar regrouped into CAMPAIGNS / FULFILMENT /
  CATALOG / FINANCE / OPS with attention badges, matching the wireframe.
- `src/features/ops/components/ops-shell.tsx` — renders the groups, shows
  badges, drawer state from the UI store.
- `src/app/ops/(console)/layout.tsx` — resolves the badge counts once for
  every console screen (best-effort; a failing summary never breaks the shell).
- `src/app/ops/(console)/analytics/page.tsx` — new stub so the nav has no dead
  link.
- `src/stores/*` — zustand layer (see `README-ZUSTAND.md`).

## Suggested order for the remaining work

1. Dashboard tile row + campaign table (step 05) — the screen staff live on.
2. Printables: PO document (18), receipt (68).
3. Import wizard (39) and the policy translation editor (41).
4. Remaining partials: failed-campaign queue view (21), admin-placed order
   (31), notification centre (06), session list after a password change (48).
