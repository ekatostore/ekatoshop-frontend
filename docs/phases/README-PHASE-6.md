# Phase 6 — Campaign management (ops)

The first ops-console surface: manage campaigns end to end — list, detail,
lifecycle (publish / extend / cancel), price tiers, images, and creation. This
replaces the `/ops/campaigns` placeholder from Phase 2. Depends on Phases 0–3.

Verified: every file parses; the ops-campaigns types + format type-check strict.

## Screens

| Route | What it does |
|---|---|
| `/ops/campaigns` | Table with search + status filter, pagination; "New campaign" (edit perm). |
| `/ops/campaigns/new` | Create a draft — searchable product/supplier/category pickers + fields. |
| `/ops/campaigns/[id]` | Detail: lifecycle actions, details, tier editor, image editor. |
| `/ops/campaigns/[id]/edit` | Edit the campaign's own fields. |

## Files

```
src/features/ops-campaigns/
├─ types.ts  format.ts (status meta, status filters, publishBlockers)
├─ queries.ts   listCampaigns · getCampaign · hasFxRate
├─ actions.ts   create/update/publish/extend/cancel · tier CRUD · image CRUD
└─ components/
   ├─ campaign-table.tsx     campaign-filters.tsx (URL-driven)
   ├─ resource-picker.tsx    searchable catalog picker (product/supplier/category)
   ├─ campaign-create-form.tsx   campaign-edit-form.tsx
   ├─ lifecycle-actions.tsx  (publish / extend / cancel, permission-gated)
   ├─ tier-editor.tsx        image-editor.tsx
src/app/ops/(console)/campaigns/
├─ page.tsx  new/page.tsx  [id]/page.tsx  [id]/edit/page.tsx
```

## How it works

**Gated at three levels.** Every page runs `guardArea("campaigns")` (view;
401 → session-expired, 403 → no-access). Actions are gated in the UI by role —
publish needs **approve**, extend/cancel/create/edit need **edit** — and the
Server Actions hit Django, which enforces the same and returns typed errors we
surface. Nothing trusts the client.

**Publish tells you what's missing.** A draft can only go live with at least one
tier, a landed cost, a future deadline, and an FX rate on the shelf. The publish
button is disabled with that exact checklist (`publishBlockers` + an FX-exists
check), mirroring the backend's 400 instead of letting you hit it.

**Tiers freeze when money lands.** Once the first buyer pays, the API locks
tiers and MOQ (`tiers_locked`); the tier editor hides its controls and explains
why, and MOQ is disabled in the edit form. The backend is the real guard.

**Catalog pickers, not giant selects.** Product / supplier / category are chosen
with a searchable picker that queries the catalog read endpoints through the BFF
(`?search=`), so a large catalog stays usable. These are set at creation and
fixed thereafter; the deadline moves through the extend action.

**Money stays a string** — tier prices, landed costs, progress are parsed only
to display.

## Verify (once installed)

```bash
bun run api:types && bun run typecheck && bun run lint && bun dev
```

1. `/ops/campaigns` lists campaigns; search and the status filter live in the
   URL. As a role without campaigns-edit, "New campaign" is hidden.
2. Create → pick a product/supplier/category (type to search), fill the fields →
   draft detail. Add a tier and an image; the Publish button's checklist clears
   as you do, then publishes (needs approve).
3. On a live campaign: Extend deadline and Cancel (with reason) work for edit
   roles. On a campaign with a paid order, tier controls are gone and MOQ is
   locked.

## Notes

- **Names vs ids.** `CampaignAdmin` returns product/supplier/category as ids
  only; the detail page leans on the title (which carries the product) rather
  than resolving each name with extra fetches. If you want the names shown, I can
  resolve them from the catalog `GET /{id}/` endpoints — say the word.
- Ordering/sort on the list uses the backend default; the filter set is search +
  status (the documented staff filters also include supplier/category ids, which
  the pickers could drive later).
- As always, nothing type-checks against the API until `bun run api:types`.

## Next

Phase 7 — fulfilment: purchase orders (issue/pay/advance) and shipments
(create/advance/receive/exception/last-mile), driving the MOQ→PO→shipment flow
from the console.
