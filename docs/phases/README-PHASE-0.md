# Phase 0 — Foundation

Everything the auth phase sits on: typed API layer, BFF session plumbing, error
normaliser, formatters and the auth primitives, plus a dev-only kit page that
proves them.

Verified: every file parses; the framework-agnostic modules (`errors`, `money`,
`date`, `phone`, `password`, `cn`, `tokens`, `variants`) type-check under
`strict` + `noUncheckedIndexedAccess`. The Next-dependent files can't be
type-checked until the project is installed — step 3 below is that check.

## 1. Where the files go

Drop `src/` and the four root files over the scaffold from the init zip. The
design-system files (`tailwind.config.ts`, `tokens.ts`, `globals.css`,
`fonts.ts`, `cn.ts`, `variants.ts`, `postcss.config.mjs`, `.prettierrc.json`)
are included again here so this zip is self-contained — they're unchanged apart
from `layout.tsx`, which now mounts the providers.

```
src/
├─ app/
│  ├─ api/v1/[...path]/route.ts   BFF proxy → Django, attaches the bearer token
│  ├─ dev/kit/                    page.tsx · kit-interactive.tsx · api-probe.tsx
│  ├─ layout.tsx  fonts.ts  globals.css
├─ components/ui/                 Button Input PasswordInput PhoneInput OtpInput
│                                 ResendButton Checkbox Field Callout Pill
│                                 Spinner Toaster · variants.ts · index.ts
├─ hooks/use-countdown.ts
├─ lib/
│  ├─ api/  errors.ts server.ts client.ts form.ts schema.d.ts(placeholder)
│  ├─ auth/ session.ts guards.ts password.ts
│  ├─ format/ money.ts phone.ts date.ts
│  └─ cn.ts
├─ providers/query-provider.tsx
├─ styles/tokens.ts
├─ env.ts
└─ proxy.ts                       Next 16 route gate (was middleware.ts)
```

## 2. Generate the client first

```bash
cp .env.example .env.local        # set API_BASE_URL
# save the OpenAPI JSON as openapi/ekatostore.json, then:
bun run api:types
```

`src/lib/api/schema.d.ts` ships as an empty placeholder, so **every typed call
is a compile error until you run this**. That's deliberate: a silently untyped
API layer is the failure this phase exists to prevent.

## 3. Verify (the Phase 0 exit gate)

```bash
bun run typecheck && bun run lint
bun dev
```

1. `/dev/kit` renders every primitive. Check at 390px and 1180px.
2. The **API probe** card shows a live campaign count — that's a typed call
   through `publicApi()` reaching Django and coming back shaped.
3. Open devtools → Application → Cookies. After Phase 1 sign-in there's an
   `eka_c` / `eka_s` cookie marked HttpOnly, and `document.cookie` returns
   nothing for it.
4. `curl -i localhost:3000/api/v1/auth/staff/login/ -X POST` → 403
   `proxy_blocked`. Session-minting endpoints are not reachable from the
   browser.
5. `/dev/kit` in a production build → 404.

## 4. Decisions worth knowing

**The browser never holds a token.** Server Actions mint sessions and write the
cookie; the catch-all proxy attaches it to client-side reads. The proxy
forwards four request headers (including `Idempotency-Key`) and four response
headers — never `set-cookie`, so Django can't set cookies on our origin.

**Auth endpoints are blocked at the proxy** (`BLOCKED_PREFIXES` in
`route.ts`). If a token could be minted through the proxy it would land in the
browser's fetch response, which defeats the whole arrangement. Phase 1's
Server Actions call those endpoints server-side instead.

**`proxy.ts` is optimistic.** Cookie presence only, so no protected shell
flashes for a signed-out person. A stale cookie still reaches the page and the
401 from Django is what routes to "Session expired" — the gate is UX, the data
layer is the authority. It also sets `X-Robots-Tag: noindex` on `/ops/*`.

**One error type.** `normalizeApiError` folds your `{code, detail, ...}`
envelope and DRF's `{field: [msg]}` into `ApiError`, with `attemptsRemaining`,
`retryAfter`, `resendAvailableIn`, `lockedUntil` and `fieldErrors` as typed
fields plus `isSessionEnded` / `isForbidden` / `isLocked`. `applyApiError()`
pushes field errors onto a react-hook-form and returns anything left over for
the form-level callout.

**Countdowns run against a wall-clock deadline**, not a decrementing counter,
so a backgrounded tab or a sleeping phone resumes on the right number. Every
timer is seeded from the API's `resend_available_in` — never a client guess.

**Money stays a string.** `formatGhs` parses only to display; no float
arithmetic on amounts anywhere.

## 5. One thing I still need

`CUSTOMER_SESSION_MAX_AGE_DAYS` defaults to 30 for the "Keep me signed in"
cookie. If Django's token TTL is shorter, the cookie outlives the token and the
person gets a silent 401 instead of a clean sign-in prompt. Give me the TTL
(and whether it slides on activity) and I'll match the cookie to it.

## 6. Next

Phase 1, in this order: customer sign-up → verify → sign-in → phone-first entry
(`/auth/customer/start/`) → forgot password → password updated + sessions, then
staff sign-in + 2FA → reset → invite → session-expired → no-access.
