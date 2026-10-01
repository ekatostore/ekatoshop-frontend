# Session location, device & termination — frontend (27 Sep 2026)

Matches the backend change of the same name. Unit tests pass. Typecheck was
diffed against the previous tree with stub types (no `node_modules` where this
was written), so run the real checks after installing.

## After pulling

```powershell
bun run api:sync      # regenerate schema.d.ts with the new session fields
bun run typecheck
bun test
```

Env (both optional, defaults shown in `.env.example`):

- `TRUSTED_PROXY_HOPS=1`: proxies in front of Next that append to
  `X-Forwarded-For`. The visitor is taken that many entries from the right.
  1 fits Vercel, a single NGINX and `next dev`; Cloudflare → NGINX → Next is 2.
- `NEXT_PUBLIC_GEOIP_ATTRIBUTION=dbip`: `dbip`, `maxmind` or `none`. Match
  whichever provider `update_geoip` uses.

The backend's `TRUSTED_PROXY_IPS` must include the address Next connects from
(the default `127.0.0.1,::1` covers the same machine).

## Forwarding the real visitor

Django sees every request as coming from the Next server, so all four paths
that reach it now send `X-Forwarded-For` and `X-Forwarded-User-Agent`:

- the BFF proxy (`app/api/v1/[...path]/route.ts`), from the incoming request;
- `serverApi()` and `rawServerJson` / `rawServerCall`, from `next/headers`;
- the new `authApi()`, used by every sign-in, 2FA, OTP, signup, reset and
  invite action. These mint the sessions, so they matter most.

`publicApi()` (catalog reads) deliberately doesn't forward, so shop pages stay
cacheable. Logic lives in `lib/api/client-ip.ts` (pure, tested) and
`lib/api/forward.ts`.

The backend note's snippet takes the *first* forwarded entry. Behind an
appending proxy that entry is whatever the browser sent, which would let
someone fake a familiar country and avoid the new-country sign-in alert. We
take the entry the trusted proxy added instead. If Next is exposed directly
with no proxy in front, the header can still be spoofed; put a proxy in front
in production.

Also fixed: the proxy now sends `auth/customer/*` with the customer cookie
(it used the staff one).

## Screens

- **My account → Sessions** and **Profile & security → Signed-in devices**:
  the backend's device label and type icon, location with a flag (full
  city/region/country on hover), and the geolocation attribution with an
  "approximate" note, shown only when something was actually geolocated.
  Sign-in history rows show location too.
- **Settings → Users**: a Sessions button per person opens a drawer listing
  their devices. Edit access can sign out one device or all (with a confirm
  step). A non-Owner viewing an Owner or Finance sees the list with a note
  instead of the buttons; the backend enforces the rule either way and its
  message is shown if it refuses. Your own row links to My account.

## Not done

- No customer-facing sessions screen (the storefront never had one).
