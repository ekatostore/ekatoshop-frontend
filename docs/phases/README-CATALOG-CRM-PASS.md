# Catalog, CRM, messaging & analytics design pass (wireframes 27–36)

Twelve screens rebuilt to the designs, responsive to phone width.
Backend gaps: [`docs/API-GAPS-CATALOG-CRM.md`](../API-GAPS-CATALOG-CRM.md).

| Screen | Route |
|---|---|
| Product catalog (+ bulk import) | `/ops/catalog?q=&category=&supplier=` |
| Product editor | `/ops/catalog/products/<id>`, `/ops/catalog/products/new` |
| Categories + edit drawer | `/ops/catalog?tab=categories` |
| Suppliers (+ detail panel) | `/ops/catalog?tab=suppliers&supplier=<id>` |
| Add / edit supplier | `/ops/catalog/suppliers/new`, `/ops/catalog/suppliers/<id>` |
| Customer profile (Overview) | `/ops/customers/<id>` |
| Customer CRM tabs | `/ops/customers/<id>?tab=orders\|payments\|refunds\|messages\|notes` |
| Place order for customer | `/ops/customers/<id>/orders/new` |
| Analytics | `/ops/analytics?window=30d\|90d\|12m` |
| View → join conversion | `/ops/analytics/conversion?channel=&device=&buyer=&compare=` |
| Messaging | `/ops/messaging?template=<id>` (send log: `?tab=log`) |

The two customer designs are combined: Overview uses the profile layout; the
other tabs use the CRM layout (identity + lifetime left, table right).

"Launch campaign" on a product opens `/ops/campaigns/new?product=<id>` with
product, category, supplier and title filled in.

## New shared pieces
`Drawer` (native `<dialog>`, full-width on phones). Nav items accept `match`
prefixes (Suppliers owns `/ops/catalog/suppliers/…`). `ScheduleReportDialog`
takes `triggerIntent`.

## Decisions applied
- **Template bodies are per language + channel.** Each channel tab edits its own
  body; rows without a channel are the language's shared wording and are shown
  (with a note) until that channel gets its own. The nudge composer pre-fills
  each channel the same way. Switching tab/language with unsaved edits asks first.
- **Subcategories can inherit their parent's duty class.** The drawer offers
  "Inherit from {parent} ({class})"; top-level categories must choose one. The
  table shows "inherits" with the effective class on hover.
- **Recording MoMo/cash on staff-placed orders needs Owner/Finance.** Others
  see those options disabled and send a payment link.

## Behaviour notes
- Category reorder: drag on desktop; arrow buttons on phones and for keyboard
  users. Reordering stays within a level; change the parent in the drawer.
- Deleting a category is blocked while products or subcategories use it.
- The template editor is a plain textarea over a highlight layer, so
  `{{ variables }}` are coloured while editing stays accessible. SMS length is
  counted on the rendered sample, GSM-7 vs Unicode, with a cost estimate.
- Bulk import CSV: `sku,title,category,supplier,landed,warranty` with a header;
  category/supplier by name.

## Verify locally
```bash
bun install
bun run typecheck
bun run test --run   # adds catalog, crm and messaging suites
bun run lint
```
