# Backend catch-up patch — names, facets, PO search, settings schema

Consumes the backend additions: inline related-names on detail serializers, the
campaign facets endpoint, PO-list search, and the typed settings schema. Drop
each file over the same path from its original zip; two files are new.

Verified: every file parses; all changed type modules type-check strict.

## 1. Names inline — no more resolve-by-id

Detail responses now carry the human name beside each id, so the screens show
names directly (no extra fetches).

| Surface | Now shows | Replaces |
|---|---|---|
| Campaign detail | Product (title · SKU), Supplier, Category | zip 15 |
| Orders table + detail | Customer (name + phone), Campaign, Option (tier) | zip 17 |
| Refunds table + detail | Customer, Campaign | zip 17 |
| PO table + detail | Supplier, Campaign; line items show product title/SKU | zip 16 |
| Shipment detail | Each line shows its PO code + campaign (was a truncated id) | zip 16 |

Files: `ops-campaigns/types.ts` + `campaigns/[id]/page.tsx`; `ops-orders/types.ts`
+ `order-table.tsx` + `orders/[id]/page.tsx`; `ops-money/types.ts` +
`refund-table.tsx` + `money/refunds/[id]/page.tsx`; `fulfilment/types.ts` +
`po-table.tsx` + `purchase-orders/[id]/page.tsx` + `shipments/[id]/page.tsx`.
All the new fields are optional, so nothing breaks if the API omits one.

## 2. Campaign facets (zip 15)

`GET /campaigns/campaigns/facets/` drives real filter chips: the campaign list
now filters by **category** and **supplier** (each option shows its count) as
well as status, and the list search covers product title/SKU too. Files:
`ops-campaigns/types.ts` (FacetCount, CampaignFacets), `queries.ts`
(getCampaignFacets), `campaign-filters.tsx`, `campaigns/page.tsx`.

## 3. Searchable PO picker (zip 16)

Create-shipment's PO list is now a search box (code / supplier / campaign) over
`GET /fulfillment/purchase-orders/?search=`, with selections persisting across
searches so a batch can be assembled from several queries. Each row shows the
supplier and campaign. File: `create-shipment.tsx`.

## 4. Structured settings editor (zip 22)

`GET /platform/settings/schema/` returns typed per-key metadata, so the General
tab renders real controls — switches for booleans, number inputs with min/max/
step, selects for choices — instead of raw JSON, saving through the same
`PUT /settings/<group>/`. New file `settings-schema-form.tsx`; changed
`platform/types.ts`, `queries.ts`, `settings/page.tsx`. If the schema endpoint
returns nothing, it falls back to the previous JSON editors, so it degrades
safely.

## Apply

Copy each file over the same path. New files: `settings-schema-form.tsx` and
(carried in this patch) the rewritten `campaign-filters.tsx`, `create-shipment.tsx`,
`campaigns/page.tsx`, `settings/page.tsx`. Run `bun run api:types && bun run
typecheck && bun run lint` — the new fields/endpoints are all in the regenerated
schema.

## Still open (bigger, genuinely new UI)

- **Ledger journal / lines browser** — the backend now has the filters
  (`source_type`, `posted_from/to`, `po_id/refund_id/supplier_id`, `account_name`)
  for a proper drill-down; that's a net-new surface (a Journal tab on the ledger
  page) rather than a patch. Say the word and I'll build it.
- Settlements list + `fees/post` + per-campaign `fail-and-refund` remain wired
  endpoints without a screen; small adds if you want them.
