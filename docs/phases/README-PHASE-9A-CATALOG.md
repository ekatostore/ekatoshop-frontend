# Phase 9a — Catalog (ops)

The first slice of the final console phase: products, suppliers, categories,
duty classes and FX rates. Replaces the `/ops/catalog` placeholder. Depends on
Phases 0–3, Phase 6 (reuses `ResourcePicker`), and the Cloudinary uploads drop
(zip 18).

Verified: every file parses; catalog types type-check strict.

## Screens

`/ops/catalog` — one page, tabbed:

| Tab | Area | What it does |
|---|---|---|
| Products | campaigns | Table → product detail (edit + media). New-product dialog. |
| Suppliers | campaigns | Table + create/edit dialog; deactivate (soft delete). |
| Categories | campaigns | Table + create/edit dialog (duty-class picker). |
| Duty classes | settings_admin | Table + create/edit dialog. |
| FX rates | settings_admin | Table + new-rate dialog. |

`/ops/catalog/products/[id]` — product detail: edit form + **Cloudinary media**.

## Files

```
src/features/catalog/
├─ types.ts  queries.ts (list + get)  actions.ts (CRUD for all five resources)
└─ components/
   ├─ catalog-tabs
   ├─ products-panel · product-edit-form · product-media (Cloudinary)
   ├─ suppliers-panel · categories-panel
   └─ duty-panel · fx-panel
src/app/ops/(console)/catalog/
├─ page.tsx  products/[id]/page.tsx
```

## How it works

**Mixed-area gating on one page.** The page runs `guardArea("campaigns")` — the
primary catalog area. The Duty-classes and FX-rates tabs only appear with
`settings_admin` view, and their edits need `settings_admin` edit; products /
suppliers / categories edits need `campaigns` edit. Buttons hide accordingly and
the Server Actions enforce the same server-side.

**Product media uses the signed uploader.** The detail page's media editor is
`<ImageUploader folder="products">` — signed direct-to-Cloudinary upload, storing
the `secure_url`, with thumbnails served through `cldUrl` transforms. No image
bytes touch our server.

**Soft delete.** Products and suppliers DELETE deactivates (is_active=false)
server-side; a product's Active toggle reactivates it from the detail form.

**Pickers, not dumps.** Category/supplier/duty-class references use the
searchable `ResourcePicker` so large catalogs stay usable in the forms.

**Money/decimals stay strings** — FX rates, duty rates, landed costs shown as
sent; specs edited as JSON.

## Verify (once installed)

```bash
bun run api:types && bun run typecheck && bun run lint && bun dev
```

1. `/ops/catalog` → Products/Suppliers/Categories tabs; Duty/FX appear for
   settings-admin roles. Create a duty class → a category (pick that duty class)
   → a supplier → a product (pick category/supplier).
2. Open the product → edit its fields and upload an image (goes to Cloudinary,
   renders an optimized thumbnail).
3. Add an FX rate — campaigns now have what they need to publish (Phase 6).

## Notes / follow-ups

- **Catalog tables show the first page.** The panels render page 1 of each
  resource; search + pagination on the tables themselves is a straightforward
  follow-up (the `ResourcePicker` already covers searchable *selection*, which is
  where it matters for building campaigns/POs). Say the word and I'll add
  URL-driven search+paging to the tables.
- Supplier reactivation isn't surfaced yet (only deactivate); easy to add a
  toggle like the product one.
- Specs / title_translations are edited as JSON (specs) / omitted
  (translations) — a structured editor is a later nicety.

## Remaining in Phase 9

- **9b — CRM:** the customer directory (`/ops/customers`), detail with lifetime
  value / held funds / orders-by-status, suspend / unsuspend, notes, and the
  secure payout-link.
- **9c — Platform:** settings groups, the roles editor, notification templates /
  translations / log, channel configs, audit log, the campaigns & operations
  analytics dashboards, and catalog CSV import / data export.
