# ekatostore-web

Frontend for **ekatostore** — a group-buying / pre-order commerce platform for
Ghana. One Next.js app serves two experiences from one codebase:

- **Storefront** (`/`) — discovery, checkout (Paystack), and post-purchase
  (orders, tracking, wallet, referrals, support) for customers.
- **Ops console** (`/ops`) — campaigns, fulfilment (POs + shipments), money
  (orders, refunds & payouts, ledger/finance), catalog, CRM, and platform
  (settings, roles, messaging, audit, analytics) for staff.

Built against the ekatostore Django API. **See [RUNNING.md](./RUNNING.md) to get
it running.**

## Stack

- **Next.js 15** (App Router, RSC, Server Actions) on **Bun**
- **TypeScript** (strict), **Tailwind CSS v4**
- **TanStack Query** (client cache), **openapi-fetch** (typed API client)
- **react-hook-form**, **sonner** (toasts), **lucide-react**, **input-otp**,
  **libphonenumber-js**, **date-fns**
- Env validation via **@t3-oss/env-nextjs** + **zod**

## Architecture in one screen

- **No API token in the browser.** Sign-in Server Actions mint a session and
  store it in an httpOnly cookie (`eka_c` customer / `eka_s` staff). A BFF proxy
  at `src/app/api/v1/[...path]/route.ts` forwards browser calls to Django and
  attaches the bearer from the cookie. Session-minting endpoints are blocked
  through the proxy.
- **Sliding sessions.** Cookies are sized to the API's `expires_at` and
  re-stamped after each authenticated call (customer 30d idle, staff 8h idle).
- **Route gate.** `src/proxy.ts` (exposed as `src/middleware.ts` on Next 15)
  optimistically redirects signed-out users away from protected shells; the
  authoritative check is the Django 401, which routes to "Session expired".
- **RBAC.** Staff screens gate on `permissions[area][action]` from
  `auth/staff/me`; moving money gates on the `can_move_money` flag
  (Owner/Finance), independent of the permission matrix.
- **Money is always a string.** Amounts are never parsed into JS floats — only
  formatted for display.
- **Images** upload straight to **Cloudinary** (signed direct uploads); the app
  stores the returned `secure_url` and serves optimised delivery URLs.

## Layout

```
src/
├─ app/
│  ├─ (shop)/            storefront routes (/, browse, campaigns, checkout, orders, account, …)
│  ├─ (auth)/            customer sign-in / signup / verify / reset
│  ├─ ops/               staff console (login + (console) group: campaigns, fulfillment, money, …)
│  ├─ secure/payout/     public single-use payout-number page
│  └─ api/v1/[...path]/  BFF proxy to Django
├─ features/             one folder per domain: types · queries (server) · actions ("use server") · components
│  ├─ auth, shop, orders, checkout, account, uploads
│  └─ ops-campaigns, fulfilment, ops-orders, ops-money, ops-ledger, catalog, crm, platform, messaging, ops
├─ components/ui/        hand-built UI kit (Button, Dialog, Table, Tabs, …) + variants
├─ lib/                  api/ (client, server, errors, form), auth/ (session, guards, permissions), format/ (money, phone, date)
├─ providers/            TanStack Query provider
├─ styles/ + app/globals.css   design tokens (Tailwind v4)
└─ proxy.ts              route gate (re-exported by middleware.ts)
```

## Per-phase notes

The build history and design rationale for each slice live in
[`docs/phases/`](./docs/phases) (foundation, auth, discovery, checkout,
post-purchase, the ops console, Cloudinary uploads, and the finance surfaces).
