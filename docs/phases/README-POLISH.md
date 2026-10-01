# Polish patch — small deferrals from the phase READMEs

Six files (one new, five replacements) closing the genuinely-small items flagged
across the phases. Drop each over the same path from its original zip.

Verified: every file parses.

## What's fixed

| Item | Phase | Files |
|---|---|---|
| **Catalog table search + pagination** (products / suppliers / categories) | 9a | `catalog-search.tsx` (new) · `catalog/page.tsx` (replaces zip 19) |
| **Supplier reactivation** (was deactivate-only) | 9a | `suppliers-panel.tsx` (replaces zip 19) |
| **Audit metadata drawer** | 9c | `audit-panel.tsx` (replaces zip 22) |
| **Translation edit & delete** | 9c | `messaging/actions.ts` + `templates-panel.tsx` (replace zip 22) |

## Details

**Catalog search + paging.** Each of the three big catalog tabs gets a search box
(`?q`) and Previous/Next paging (`?page`), both scoped to the active tab and
reset on tab switch. The queries already accepted `search`/`page`; the page now
wires them and the panels are unchanged. Duty/FX tabs stay unpaged (short lists).

**Supplier reactivation.** An inactive supplier now shows a reactivate control
(PATCH `is_active: true`) next to the row instead of only a deactivate; active
rows still deactivate (soft delete).

**Audit metadata drawer.** Each audit row gets a view button that opens a dialog
with the actor, target, and the full `metadata` JSON pretty-printed — the detail
that the flat table couldn't show. (Uses an explicit button rather than a
row-level click so it doesn't depend on the `Tr` primitive forwarding handlers.)

**Translation edit & delete.** The template dialog's translation list now has
edit (loads the row into the sub-form, which then updates instead of creating)
and delete. A new `deleteTranslation` action backs the delete. The list is
re-derived from the freshest props, so it updates in place after each change
without reopening the dialog.

## Apply

Copy each file over the same path in your tree (they replace the versions from
zips 19 and 22; `catalog-search.tsx` is new). No other files change; the actions
and queries these call are the existing ones.

## Still open (larger — not in this patch)

These were flagged too but are bigger than "polish", so they're left for a
deliberate pass — happy to pick up any:

- **Names vs ids** on detail pages (campaign → product/supplier/category;
  PO/shipment → supplier/campaign; order/refund → customer/campaign) — needs
  resolve-by-id fetches wired into each detail page.
- **Ledger extra surfaces** — journal entries / lines browsing, settlements
  list, `fees/post`, and per-campaign `fail-and-refund` (belongs on the campaign
  detail).
- **Searchable PO picker** for Create-shipment (currently first-page checkboxes).
- **Campaign list facet filters** (supplier / category).
- **Structured settings editors** (per-key forms instead of raw JSON).
