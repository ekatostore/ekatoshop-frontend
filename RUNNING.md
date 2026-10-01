# Running ekatostore-web

## 1. Prerequisites

- **Bun ≥ 1.1** (recommended — the scripts and lockfile assume it).
  Node ≥ 18.18 + npm also work; see the note at the bottom.
- The **ekatostore Django API** running and reachable (default
  `http://127.0.0.1:8000`). Follow its own runbook: `migrate`, `createsuperuser`,
  `runserver`, with a Paystack **test** key in its `.env` for checkout/webhooks.

## 2. Install

```bash
bun install
```

## 3. Configure env

```bash
cp .env.example .env
```

Then edit `.env`:

| Var | What | Default |
|---|---|---|
| `API_BASE_URL` | Django origin the BFF forwards to (server-only) | `http://127.0.0.1:8000` |
| `API_SCHEMA_URL` | Where `api:pull` fetches the OpenAPI JSON | `…/api/schema/?format=json` |
| `NEXT_PUBLIC_APP_URL` | This app's public URL | `http://localhost:3000` |
| `CUSTOMER_SESSION_MAX_AGE_DAYS` | "Keep me signed in" cookie cap | `30` |

`API_BASE_URL` is **server-only** — the browser never calls Django directly; all
traffic goes through the BFF at `/api/v1/*`.

## 4. Generate the typed API client (recommended)

The repo ships a permissive placeholder at `src/lib/api/schema.d.ts` so `bun dev`
boots immediately, but `typecheck`/`build` want the real types. Generate them
from the OpenAPI document:

```bash
# Option A — pull it from the running backend, then generate:
bun run api:sync

# Option B — if you already have the spec file, drop it in and generate:
cp /path/to/ekatostore-openapi.json openapi/ekatostore.json
bun run api:types
```

Both write `src/lib/api/schema.d.ts`. Re-run whenever the API contract changes.

> If your backend isn't on `http://127.0.0.1:8000`, edit the URL in the
> `api:pull` script (package.json) — or skip `api:pull` and just drop the spec
> at `openapi/ekatostore.json`, then `bun run api:types`.

## 5. Run

```bash
bun run dev      # http://localhost:3000
```

- Storefront: `/` (browse), `/login` (phone-first customer sign-in)
- Ops console: `/ops` (dashboard), `/ops/login` (staff sign-in)

Use a **superuser** staff login first — it bypasses RBAC so every console screen
is reachable while you explore; create per-role staff to exercise the gating.

## 6. Production build

```bash
bun run api:types   # ensure real types first — build type-checks
bun run build
bun run start
```

## Notes & toggles

- **Route gate.** `src/middleware.ts` re-exports the gate from `src/proxy.ts`
  (which is named for Next 16, where middleware becomes `proxy.ts`). On Next 15
  the shim is what activates it — keep both.
- **`next.config.ts`** ships with `reactCompiler` and `typedRoutes` **off** so a
  clean install boots with no extra dependency and no dynamic-href type friction.
  Turn `reactCompiler` on after `bun add -d babel-plugin-react-compiler`; turn
  `typedRoutes` on if you adopt the generated `Route` types.
- **Images.** `next.config.ts` allowlists `res.cloudinary.com` and localhost.
  Cloudinary credentials live on the **backend** (it signs uploads); the frontend
  only needs the host allowlisted. Add your real media host there if it differs.
- **Lint** (`bun run lint`) is optional and not on the dev/build path; if the
  flat-config versions drift, it won't stop the app from running.
- **npm instead of Bun:** `npm install`, `npm run dev`, `npm run build` all work.
  The only Bun-specific script is `api:sync` (it calls `bun run` internally) —
  npm users can run `npm run api:pull` then `npm run api:types` separately.

## Quick smoke test

1. `bun run dev`, open `/` — the storefront shell renders (empty product feed
   until the backend has live campaigns).
2. `/ops/login` — sign in with the Django superuser; land on `/ops`.
3. Create a duty class → category → supplier → product → campaign (with a tier,
   landed cost, future deadline, and an FX rate) → **Publish**. It now appears on
   the storefront.
