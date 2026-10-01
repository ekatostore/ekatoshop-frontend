# ekatostore-web — Project Initialization

## 1. Commands

Either run `./init.sh` (does everything below, plus scripts, strict tsconfig and the folder skeleton), or run them by hand:

```bash
# Scaffold — Next.js App Router, TypeScript, Tailwind v4, ESLint, src/, React Compiler, Bun
bun create next-app ekatostore-web \
  --typescript --tailwind --eslint --app --src-dir \
  --import-alias "@/*" --use-bun --react-compiler --yes

cd ekatostore-web

# Runtime
bun add \
  @tanstack/react-query @tanstack/react-query-devtools @tanstack/react-table \
  zustand immer \
  react-hook-form @hookform/resolvers zod \
  @t3-oss/env-nextjs server-only client-only \
  openapi-fetch \
  @base-ui/react class-variance-authority clsx tailwind-merge tw-animate-css \
  lucide-react sonner input-otp \
  libphonenumber-js nuqs date-fns recharts

# Dev
bun add -d \
  openapi-typescript \
  prettier prettier-plugin-tailwindcss \
  vitest @vitejs/plugin-react jsdom \
  @testing-library/react @testing-library/user-event @testing-library/dom @testing-library/jest-dom \
  msw
```

Then:

1. Copy the **design-system** zip contents over the scaffold (replaces `globals.css`, `layout.tsx`, `postcss.config.mjs`; adds `tailwind.config.ts`, tokens, fonts, `cn`, variants, Prettier config).
2. Copy `.env.example` → `.env.local`, plus `next.config.ts` and `src/env.ts` from this zip.
3. Save the OpenAPI JSON you shared as `openapi/ekatostore.json`, then `bun run api:types` → generates `src/lib/api/schema.d.ts`. Every request and response in the app is typed from this file; when Django changes, `bun run api:sync` regenerates it and `bun run typecheck` shows every call site that broke.

## 2. Package decisions

**Kept from your previous `package.json`:** TanStack Query (+ devtools), Zustand, immer, react-hook-form, `@hookform/resolvers`, zod 4, `@t3-oss/env-nextjs`, `server-only` / `client-only`, `@base-ui/react`, cva, clsx, tailwind-merge, tw-animate-css, lucide-react, sonner, recharts.

**Added:**

| Package | Why |
|---|---|
| `openapi-fetch` + `openapi-typescript` | Typed client generated from the Django OpenAPI spec — zero hand-written API types, no `any`. ~6 kB runtime. |
| `input-otp` | Accessible OTP input (paste, SMS autofill via `autocomplete="one-time-code"`, screen readers) — used by 4 auth screens. |
| `libphonenumber-js` | Ghana numbers → E.164 (`024 551 7788` ↔ `+233245517788`). Your backend treats phone as the unique identity, so normalisation must be exact. |
| `nuqs` | Type-safe URL search-param state for filters, tabs and pagination (shop search, every admin table). Shareable URLs, no `useEffect` sync. |
| `@tanstack/react-table` | Headless tables for the Admin CMS (sorting, selection, column visibility). |
| `date-fns` | Deadlines, countdowns ("14h left"), resend timers, SLA dates. Tree-shakeable. |
| `prettier-plugin-tailwindcss` | Enforces the "organised Tailwind classes" rule automatically, including inside `cn()` / `cva()`. |
| `vitest` + Testing Library + `msw` | Unit/component tests; `msw` mocks Django from the OpenAPI shapes. Playwright arrives in the hardening phase. |
| `babel-plugin-react-compiler` | Installed by `--react-compiler`. See note below. |

**Dropped:**

| Package | Why |
|---|---|
| `@base-ui-components/react@1.0.0-rc.0` | Duplicate — the pre-release name of `@base-ui/react`. Keeping both ships two copies of the primitives. |
| `jose` | Django issues **opaque** tokens (per the spec), so there's no JWT to verify on our side. Add back only if we decide to sign our own cookie payload. |
| `next-themes` | No dark mode in the design spec. Trivial to re-add later. |

**React Compiler:** it auto-memoises components and hooks, so we don't litter the code with `useMemo`/`useCallback`. We still write them deliberately where a stable reference is a contract (Zustand selectors returning objects, values handed to third-party libs, context values). If you'd prefer it off for now, delete `reactCompiler: true` in `next.config.ts` — nothing else depends on it.

## 3. Folder structure

```
src/
├─ app/
│  ├─ (shop)/                 Customer app — feed, campaign, checkout, orders, account
│  ├─ (shop-auth)/            /signup /login /login/code /verify /forgot-password …
│  ├─ ops/
│  │  ├─ (auth)/              /ops/login /ops/login/2fa /ops/forgot-password /ops/reset /ops/invite/[token]
│  │  └─ (console)/           Admin CMS (dashboard, campaigns, orders, money, catalog…)
│  ├─ api/v1/[...path]/       BFF proxy: forwards to Django, injects Bearer from httpOnly cookie
│  ├─ fonts.ts  globals.css  layout.tsx
├─ components/
│  ├─ ui/                     Primitives: Button, Input, PhoneInput, OtpInput, Pill, Callout, Toggle, Progress…
│  └─ layout/                 Shells: mobile top bar, bottom nav, auth split-panel, ops sidebar
├─ features/<domain>/         auth, campaigns, orders, refunds… — each owns components/, actions/, schemas/, hooks/
├─ lib/
│  ├─ api/                    schema.d.ts (generated), server client, browser client, error normaliser
│  ├─ auth/                   cookie names, session read/write, guards
│  └─ format/                 money (₵, NUMERIC→display), phone, dates
├─ providers/                 QueryClientProvider (the only broad client boundary)
├─ stores/                    Zustand — UI state only (sheets, drawers, filters draft); never server data
├─ styles/tokens.ts
├─ env.ts
└─ proxy.ts                   Next 16's successor to middleware.ts — optimistic route gating by cookie
```

## 4. Auth architecture (proposal — confirm in Clarifications)

- **Backend-for-Frontend.** The browser never holds a Django token. Server Actions (login, signup, verify, reset) call Django server-side and set an **httpOnly, Secure, SameSite=Lax** cookie. Customer and staff use **separate cookies** (`eka_c` / `eka_s`) because the spec defines two bearer schemes.
- **Reads.** RSC pages fetch with the server client (token from cookie). Client components that need live data use TanStack Query against `/api/v1/...` on our own origin; the catch-all route handler forwards to Django with the bearer attached. Same generated types on both sides.
- **Guards.** `proxy.ts` does a cheap cookie-presence check and redirects (`/ops/*` → `/ops/login`, protected shop routes → `/login?next=`). Authoritative checks happen in the data layer: a 401 from Django clears the cookie and routes to "Session expired" (staff) or sign-in (customer).
- **Why not tokens in `localStorage` + Zustand:** XSS-exfiltratable, breaks RSC data fetching, and forces client-side auth waterfalls.
