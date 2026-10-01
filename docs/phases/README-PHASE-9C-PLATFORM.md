# Phase 9c — Platform (ops) — closes the console

The final console surfaces: the settings hub, the messaging console, and the
analytics dashboard. Replaces the `/ops/settings`, `/ops/messaging`, and `/ops`
(dashboard) placeholders. Depends on Phases 0–3 and Phase 8 (reuses the ledger
financial summary).

Verified: every file parses; platform + messaging types type-check strict.

## Screens

| Route | Area | What it does |
|---|---|---|
| `/ops` | — | Dashboard: float health + finance (ledger view), operations, campaigns funnel — each card shown only for the areas the role can see. |
| `/ops/settings` | settings_admin | Tabs: **General** (config groups), **Roles** (RBAC matrix), **Channels**, **Audit log**, **Data** (export/import). |
| `/ops/messaging` | messaging | Tabs: **Templates** (+ translations), **Send log** (filters + drain). |

## Files

```
src/features/platform/
├─ types.ts  queries.ts  actions.ts
└─ components/ settings-tabs · settings-groups · roles-panel · channels-panel
              · audit-panel · data-panel
src/features/messaging/
├─ types.ts  queries.ts  actions.ts
└─ components/ messaging-tabs · templates-panel · log-panel
src/app/ops/(console)/
├─ page.tsx (dashboard)  settings/page.tsx  messaging/page.tsx
```

## How it works

**RBAC editor, safely bounded.** Roles use a tri-state matrix per area —
none / view / edit, where "edit" = view+create+edit. `approve` and money
movement are never settable here (money is role-name gated to Owner/Finance), so
a custom role can't be edited into moving money. System roles keep their name
locked; permissions stay editable.

**Config-as-data.** The five settings groups (campaign / refund / money / tax /
notifications) are edited as JSON and PUT as a partial merge over defaults —
honest to the backend's shape, no guessing at keys.

**Area-aware dashboard.** Each analytics card only renders for a role that can
see its area (finance → ledger_finance, operations → orders_customers, funnel →
campaigns), and the queries run only for those — so a warehouse role doesn't 403
on the finance call.

**Data flows through the BFF.** CSV exports are plain download links to
`/api/v1/platform/export/...` (cookie attached, streamed via the proxy);
catalog import posts the CSV multipart to the BFF. Customers-CSV export shows
only with `orders_customers` edit (the PII bar); import only with `campaigns`
edit.

**Everything gated twice** — the tab/panel shows by permission, and every
Server Action hits Django, which enforces the same.

## Verify (once installed)

```bash
bun run api:types && bun run typecheck && bun run lint && bun dev
```

1. `/ops` shows the tiles your role can see.
2. `/ops/settings` → edit a config group's JSON and save; open Roles and flip an
   area's level; add a channel config; search the audit log; export orders CSV
   and import a catalog CSV.
3. `/ops/messaging` → create a template (then add a translation); filter the
   send log and drain the outbox.

## Notes / deferrals

- Settings groups are JSON editors (config-as-data); a per-key structured form
  is a later nicety.
- Audit rows show action/target; a metadata drawer could expand the JSON detail.
- Translations can be listed and added in the template dialog; editing/deleting
  an individual translation isn't surfaced yet.

## The console — and the frontend — is complete

Phases 0–9 plus the Cloudinary uploads and the public payout page cover the whole
app: foundation, customer auth, staff auth, shells + UI kit, discovery,
checkout, post-purchase, and the full ops console (campaigns, fulfilment, money,
catalog, CRM, platform). Remaining polish items are the small deferrals flagged
across the phase READMEs (catalog table search/paging, a few structured editors,
the metadata drawer) — say the word on any and I'll pick them up.
