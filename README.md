# Ekatostore (web)

This is the website for [Ekatostore](https://ekatostore.com), a group-buying shop for Ghana.

The idea is simple. Instead of everyone buying a laptop or a fridge on their own at Accra shop prices, people join a group buy for the same product. Each group has price tiers: the more units the group commits to, the lower the price. When the group reaches its target, we place one bulk order with the factory, ship it to Tema, clear it (duty is already in the price) and deliver to each buyer's door. If a group doesn't fill by its deadline, everyone gets their money back automatically, to the MoMo wallet or card they paid with.

This repo is the Next.js app. It talks to a separate Django API, [ekatoshop-backend](https://github.com/ekatostore/ekatoshop-backend), which holds all the data, money and business rules. You need both running to do anything useful locally.

## What's in here

One app, two very different sides:

- **The shop** (`/`). Browsing and searching group buys, product pages with the price ladder, checkout through Paystack (MoMo or card), and everything after a purchase: orders, tracking, wallet, saved items, product requests, notifications, support and account security.
- **Ops** (`/ops`). The staff console we run the business from: campaigns, purchase orders and shipments, orders and refunds, the ledger and finance reports, the catalogue, customers, messaging, settings, roles and the audit log. Staff sign in separately and must turn on two-step verification.

## Built with

- [Next.js 15](https://nextjs.org) (App Router, server components, server actions) and React 19
- TypeScript in strict mode
- Tailwind CSS v4, with our own small set of UI components in `src/components/ui`
- TanStack Query for client-side data, and `openapi-fetch` with types generated from the backend's OpenAPI schema
- react-hook-form and zod for forms and validation
- Vitest and Testing Library for tests
- Sentry for error reports and Umami for analytics (both optional, and off while their keys are blank)
- [Bun](https://bun.sh) as the package manager and script runner

## How it fits together

A few things are useful to know before you dig in:

- **The browser never talks to Django directly.** All API calls go through our own route at `src/app/api/v1/[...path]/route.ts`, which forwards them to the backend. Sign-in happens in server actions, and the session token is kept in an httpOnly cookie (`eka_c` for customers, `eka_s` for staff), so there's no token in the browser for anyone to steal.
- **Route protection lives in `src/proxy.ts`.** It sends signed-out visitors away from pages that need an account. The real check is still the backend: if Django answers 401, we show "Session expired" and ask the person to sign in again.
- **Money is a string, always.** Amounts from the API are never turned into JavaScript numbers for maths. We only format them for display, and the server does every calculation that matters.
- **Images go straight to Cloudinary.** The backend signs the upload and the browser sends the file directly to Cloudinary, so large photos never pass through our servers.

## Running it locally

### What you need

- **Bun 1.1 or newer.** Node 22 with npm works too (see the npm note further down), but the lockfile and scripts assume Bun.
- **The backend, running.** Follow the [backend README](https://github.com/ekatostore/ekatoshop-backend#readme) to get Django up on `http://127.0.0.1:8000` and to create your first staff account. The shop will open without it, but every page that loads data will fail.

### 1. Install

```bash
git clone https://github.com/ekatostore/ekatoshop-frontend.git
cd ekatoshop-frontend
bun install
```

### 2. Set up your environment file

```bash
cp .env.example .env
```

For local work the defaults in `.env.example` are fine. The ones that matter:

| Variable | What it's for | Local value |
| --- | --- | --- |
| `API_BASE_URL` | Where the backend is. Server-side only. Must start with `http://` or `https://`. | `http://127.0.0.1:8000` |
| `API_SCHEMA_URL` | Where to fetch the OpenAPI schema from | `http://127.0.0.1:8000/api/v1/schema/?format=json` |
| `NEXT_PUBLIC_APP_URL` | This app's own address | `http://localhost:3000` |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Cloudflare Turnstile (the "are you human" check) | `1x00000000000000000000AA`, the test key that always passes |

Everything else is optional: support contacts, Sentry, Umami, Paystack "Pay with Transfer". Leave them blank and those features simply stay off. Each one is explained in `.env.example`.

Never commit your `.env`. It's already in `.gitignore`.

### 3. Generate the API types

The app's API client is typed from the backend's OpenAPI schema. With the backend running:

```bash
bun run api:sync
```

This downloads the schema to `openapi/ekatostore.json` and writes `src/lib/api/schema.d.ts`. Run it again whenever the backend's API changes. If your backend isn't on port 8000, change the URL in the `api:pull` script in `package.json`.

### 4. Start it

```bash
bun run dev
```

Open [http://localhost:3000](http://localhost:3000) for the shop and [http://localhost:3000/ops/login](http://localhost:3000/ops/login) for the staff console.

### 5. Your first look around

1. Sign in to `/ops/login` with the Owner account you created on the backend (`python manage.py create_owner`). The first time, you'll be asked to set up two-step verification, which you can do with any authenticator app.
2. To see something in the shop, create a category, a supplier and a product, then a campaign with at least one price tier and a deadline in the future, and publish it.
3. Go back to `/`. Your group buy should be there, and you can sign up as a customer and join it. Checkout needs Paystack **test** keys on the backend. In development, sign-in codes are printed in the backend's terminal instead of being sent by SMS.

## Scripts

| Command | What it does |
| --- | --- |
| `bun run dev` | Starts the dev server on port 3000 |
| `bun run build` | Production build (this also type-checks) |
| `bun run start` | Serves the production build |
| `bun run typecheck` | TypeScript check, no output files |
| `bun run lint` | ESLint |
| `bun run test` | Vitest in watch mode (`bun run test --run` for a single pass) |
| `bun run format` | Prettier over the whole project |
| `bun run api:sync` | Fetches the backend schema and regenerates the API types |

## Where things live

```
src/
  app/
    (home)/           landing page
    (shop)/           the shop: browse, campaigns, checkout, orders, account…
    (auth)/           customer sign-in, sign-up, verification, password reset
    ops/              the staff console
    api/v1/[...path]/ the route that forwards browser calls to Django
  features/           one folder per area (shop, checkout, orders, account, ops-money, catalog…)
                      each with its types, server queries, server actions and components
  components/ui/      buttons, dialogs, tables, inputs and the rest of our UI kit
  lib/                API client, sessions and permissions, formatting for money, phones and dates
  proxy.ts            route protection
docs/                 design notes and the history of each build phase
```

## Good to know

- **"Invalid environment variables" when the app starts.** Something in `.env` is missing or malformed. The terminal lists which one. The usual culprit is `API_BASE_URL` without `http://` in front.
- **The Ops console keeps sending you to Account → Security.** That's on purpose. Staff can't use the console until two-step verification is on. For a throwaway local database you can set `STAFF_2FA_REQUIRED=False` in the **backend's** `.env`, but keep it on everywhere else.
- **Type errors about the API after pulling new code.** The backend probably changed. Run `bun run api:sync` again.
- **Using npm instead of Bun.** `npm install`, `npm run dev`, `npm run build` and `npm test` all work. `api:sync` calls Bun internally, so with npm run `npm run api:pull` and then `npm run api:types`.

## Tests

```bash
bun run test --run
```

Tests sit next to the code they cover (`*.test.ts` / `*.test.tsx`). Please run them, along with `bun run typecheck`, before you push.

## Deploying

Production runs on Render behind Cloudflare. The setup is in `render.yaml`, and the step-by-step notes, including environment variables, domains and what to check after a deploy, are in [DEPLOY-RENDER.md](./DEPLOY-RENDER.md).

## License

Private and proprietary. © Ekatostore Limited. All rights reserved.
