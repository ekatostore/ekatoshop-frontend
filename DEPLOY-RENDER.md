# Deploying the website on Render

`render.yaml` (repo root) creates one web service, `ekatostore-web`, in **Frankfurt**,
next to the backend. Bun installs and builds (`bun.lock` is followed exactly); the server
runs on Node. Node 22 is pinned in `.node-version`. Render checks `/api/health`.

## 1. Get the backend's private address

Render Dashboard → `ekatostore-api` → **Connect** → **Internal**. It looks like
`ekatostore-api-ab1c:10000`. Your `API_BASE_URL` is that with `http://` in front:

```
http://ekatostore-api-ab1c:10000
```

Use the private address, not `https://api.ekatostore.co`: over the private network the
backend can trust the website's forwarded buyer IP, so rate limits apply per buyer.

## 2. Create the service

1. Push this repo to GitHub with `render.yaml` and `.node-version` at the root.
2. Render Dashboard → **New → Blueprint** → choose the repo → **Apply**.
3. Fill in:

| Setting                                                     | Value                                                                  |
| ----------------------------------------------------------- | ---------------------------------------------------------------------- |
| `API_BASE_URL`                                              | The private address from step 1                                        |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`                            | Optional: your **real** Turnstile site key (the backend also sends it) |
| `NEXT_PUBLIC_SUPPORT_WHATSAPP`, `NEXT_PUBLIC_SUPPORT_EMAIL` | Optional fallbacks; Ops settings normally provide these                |

The build checks every setting (`src/env.ts`) and stops if a required one is missing.
`NEXT_PUBLIC_*` values are built into the pages: after changing one, redeploy.

When it's **Live**: `https://ekatostore-web.onrender.com/api/health` shows `{"status":"ok"}`,
and the home page shows your live group buys (which proves it reaches the backend).

If the build fails with "JavaScript heap out of memory", add the setting
`NODE_OPTIONS=--max-old-space-size=3072` and redeploy.

## 3. Your domain

1. `ekatostore-web` → **Settings → Custom Domains** → add `ekatostore.co`.
   Render adds `www.ekatostore.co` too and redirects it to `ekatostore.co`.
2. Add the DNS records Render shows, **exactly**, at your DNS provider. Usually:
   - `ekatostore.co` (the root, often written `@`): an **A** record to Render's IP, or an
     ALIAS/ANAME to `ekatostore-web.onrender.com` if your provider has those;
   - `www`: a **CNAME** to `ekatostore-web.onrender.com`.
     On Cloudflare, set both to **DNS only** (grey cloud).
3. **Verify** in Render; HTTPS is issued automatically.

The backend already expects `https://ekatostore.co` (CORS, the Paystack return page,
email links, the sign-in code host, Turnstile).

## 4. Outside services

| Where                                                      | What                                                                                |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Cloudflare → Turnstile → your widget → Hostname Management | `ekatostore.co` and `www.ekatostore.co`                                             |
| Google Cloud console → Credentials → your OAuth client     | Authorised JavaScript origins: `https://ekatostore.co`, `https://www.ekatostore.co` |
| Paystack (Test, later Live)                                | Callback URL `https://ekatostore.co/checkout/callback`                              |

## 5. Check

- Sign in at `https://ekatostore.co/ops/login` with your Owner account.
- **Real IPs**: Ops → My account → Sessions should show your real IP and city. If it shows
  a Render or Cloudflare address instead, the proxy count is off: set `TRUSTED_PROXY_HOPS`
  to `2`, redeploy and check again.
- `https://ekatostore.co/robots.txt` should allow crawling and list the sitemap
  (on any other address it blocks everything - that's intended).
- Google Search Console: add `ekatostore.co`, submit `https://ekatostore.co/sitemap.xml`.
- Paste a group-buy link into WhatsApp: the preview shows the photo and title.

## Running it

- Every push to main deploys. A failed build never replaces the live site.
- Logs: `ekatostore-web` → Logs. Rollback: Deploys → an earlier deploy → Rollback.
