# Console design pass: orders, MOQ, nudge, search, schedule

Brings eleven console screens in line with the design screenshots. The backend
work these screens need is in [`docs/API-GAPS.md`](../API-GAPS.md).

## Screen → files

| Screenshot | Route / entry point | Files |
|---|---|---|
| Master order management | `/ops/orders` | `app/ops/(console)/orders/page.tsx`, `features/ops-orders/components/{order-status-tabs,order-filters,order-table,saved-views-menu}.tsx` |
| Admin order detail | `/ops/orders/[id]` | `app/ops/(console)/orders/[id]/page.tsx`, `features/ops-orders/components/{order-detail-cards,order-header-actions}.tsx` |
| Order actions: hold | order detail ⋯ menu, or `?action=hold` | `features/ops-orders/components/hold-order-dialog.tsx` |
| Order actions: edit quantity | order detail header | `features/ops-orders/components/edit-quantity-dialog.tsx` |
| Order actions: book last mile | shipment detail, or `?action=last-mile` | `features/fulfilment/components/book-last-mile-dialog.tsx` |
| Participants in one campaign | `/ops/campaigns/[id]/participants` (new) | `app/ops/(console)/campaigns/[id]/participants/page.tsx`, `features/ops-campaigns/components/participants-view.tsx` |
| Nudge buyers | campaign header "Nudge N buyers"; participants "Message selected" | `features/ops-campaigns/components/{nudge-composer,template-editor}.tsx` |
| Extend deadline | campaign header | `features/ops-campaigns/components/extend-deadline-dialog.tsx` |
| MOQ reached: confirm & issue PO | `/ops/campaigns/moq` (new; sidebar "MOQ actions") | `app/ops/(console)/campaigns/moq/page.tsx`, `features/fulfilment/{moq.ts,components/moq-actions.tsx}` |
| Global search | ⌘K | `features/search/{types,fallback}.ts`, `features/search/components/global-search.tsx` |
| Schedule this report | Analytics | `features/analytics/components/schedule-report-dialog.tsx` |

Also added to support these screens:

- `features/ops-orders/components/{cancel-refund,message-buyer,record-payment}-dialog.tsx`,
  for the other order-detail header actions.

## Shared UI added or changed

- **`Dialog`**
  - New props: `size` (`sm` | `md` | `lg` | `xl`), `hideClose`,
    `footerStart`, `icon`.
  - Bolder title and tinted footer, matching every modal in the set.
  - Existing callers are unaffected; the default is still `sm`.
- **`Checkbox size="compact"`**: the small accent square used by the tables and
  "Tell the buyers…" rows. `children` is now optional.
- **`Field quiet`**: secondary-coloured label.
- **`Switch labelledBy`**: points the switch at a visible label.
- **New components**
  - `OptionGrid`: Daily/Weekly/Monthly and +48h/+5d/+7d/Pick date.
  - `Chip`, `TokenChip`, `AddChip`: audiences and recipients.
  - `ToggleRow`: green switch + title + hint.
  - `FilterSelect`: "Campaign: All ▾".
  - `PageLinks`: "1 2 3 4 5 →".
- **Pill tone `info`**: the blue "Customs · Tema" pill. Token added in
  `styles/tokens.ts` and mapped in `tailwind.config.ts` and `variants.ts`.
- **`lib/api/raw-server.ts` → `rawServerCall`**: like `rawServerJson`, but
  failures become a proper `ApiError` with the DRF body parsed. Used by server
  actions that call endpoints not yet in the schema.
- **`lib/format/date.ts` → `formatShortDate`**: "15 Sep".

## Behaviour notes

- **`features/ops-orders/format.ts`** is the single source for staff order
  presentation: status pill, next action, payment method/ref, payment pill,
  hold reasons, and address lines. Master orders, participants, search and
  order detail all use it. Covered by `format.test.ts`.
- **Deep links.** Master orders' NEXT ACTION column opens the right dialog
  directly:
  - `?action=hold` and `?action=record-payment` on the order detail.
  - `?action=last-mile` on the shipment detail.
  - The parameter is removed after opening.
- **Money arithmetic** (edit quantity, cost per order, MOQ fallback figures)
  is done in integer pesewas via `toPesewas`, per the rule in
  `lib/format/money.ts`.
- **MOQ confirm on a still-live campaign** (MOQ reached before the closing
  job ran) sends `allow_below_moq: true`, because the API only issues early
  that way. The dialog says so.
- **The nudge endpoint only sends the saved template to all participants**
  today. The composer already sends `body`, `customer_ids` and `send_at`. Until
  the API accepts them:
  - An edited message, a selected subset, or a schedule is ignored by the
    backend.
  - The non-participant audience chips are shown disabled.
- **Sidebar "MOQ actions"** now points at `/ops/campaigns/moq` instead of
  `/ops/campaigns?status=target_met`. `nav.test.ts` is updated.
- **Campaign detail's "View all participants"** now opens the participants
  page instead of the filtered orders list.

## Verification done in this pass

`node_modules` weren't available, so there was no full `next build`.

- **Stubbed typecheck.** Real `tsc` (strict, `noUncheckedIndexedAccess`) over
  the whole project, with third-party modules stubbed and hand-typed stubs for
  `react` and `next/navigation`. The changed files have no errors, apart from
  classes the stubs themselves cause (`cva`/`zustand` types). Three bugs were
  planted to confirm the harness catches prop and nullability errors.
- **Nav resolution.** The nav test's assertions were run against the
  transpiled `nav.ts`: 17 pass.
- **Order formatters.** Behaviour-checked against the design's labels.

Before merging, run:

```bash
bun install
bun run typecheck
bun run test
bun run lint
```
