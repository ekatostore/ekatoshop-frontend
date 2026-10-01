# Brand rename: Ekatoshop → Ekatostore

## Done in the frontend

- **All brand text:** page titles (`%s · Ekatostore`), the wordmarks
  (console, shop header, auth screens, payout page), messages, placeholders,
  support-message text, the backup-codes download
  (`ekatostore-backup-codes.txt`) and the docs.
- **Domains and example emails** now use **`ekatostore.co`** (confirmed 28 Sep 2026).
- **Tooling:** the package is `ekatostore-web` (lockfile too), and the
  OpenAPI file is `openapi/ekatostore.json` (scripts and `.gitignore`).
- **Saved browser data:** keys renamed `ekatoshop.*` → `ekatostore.*`
  (`ui`, `ops-filters`, `drafts`). `src/stores/legacy-keys.ts` moves each
  person's saved value across once, before the store loads, so saved filter
  views, UI settings and **unsaved campaign drafts** survive. It's safe to
  delete in a few months, once everyone has opened the app since.
- **Ops app user-agent:** both `EkatoshopOps/…` (current app builds) and
  `EkatostoreOps/…` are recognised, so push-device counts keep working
  before and after the app is renamed.
- **Kept on purpose:** the design file is referenced by its real filename,
  `Ekatoshop Flow.dc.html`.

## After pulling this change

1. **Swap the local OpenAPI file:** delete `openapi/ekatoshop.json` (it's
   gitignored), then run `bun run api:sync` to create
   `openapi/ekatostore.json`.
2. **Check `.env`:** set `NEXT_PUBLIC_COMPANY_NAME`, `NEXT_PUBLIC_COMPANY_EMAIL`
   and `NEXT_PUBLIC_SUPPORT_EMAIL` to the new name if they're set there.
   Purchase orders print the company name.

## Outside this repo

**Backend**

- The OpenAPI title ("ekatoshop API") and the default company name in the
  `company` settings group.
- The code SMS ("Your ekatoshop code is 418206…") and all email templates:
  confirmation link, reset, new sign-in.
- The `PUBLIC_SHOP_URL` default (`https://ekatoshop.com`), and
  `OTP_WEB_OTP_HOST` if the domain changes.
- The Django admin site title, and any export filenames.

**Ops mobile app**

- May keep sending `EkatoshopOps/…` for now; rename it whenever convenient.

**SMS provider**

- A new sender ID must be **registered** with your provider and the networks
  before it can be used; in Ghana that can take days. Keep the old ID until
  the new one is approved.

**Google Cloud**

- OAuth consent screen: app name, logo, support email.
- If the domain changes: add the new origins to *Authorised JavaScript
  origins* before switching DNS. Keep the old ones until the move is done.

**Everything else**

- Paystack business and statement name; the WhatsApp Business profile;
  domain, DNS and email addresses; app store listings.
