# Notifications bell & Audit log

Two console designs wired up: the notifications popover (bell in the top bar)
and the standalone audit log. Backend work they depend on is in
`docs/API-GAPS-NOTIFICATIONS-AUDIT.md`.

## What you get

| Screen | Where | Works today? |
|---|---|---|
| Audit log | `/ops/settings/audit` (sidebar: Ops → Audit log) | **Yes.** Names, filters, pagination, details, target links. Export waits for gap A5; "System" filter waits for A4; sentences get amounts once A3 lands. |
| Bell | Top bar, every console page | Shows "Alerts aren't switched on yet" and stops polling until gap N1 is live. |
| All notifications | `/ops/notifications` (bell → View all activity) | Same as the bell. |

`/ops/settings?tab=audit` redirects to the new page (search term kept).

## Files

```
src/features/ops/targets.ts                 target_type → console route (shared)
src/features/platform/audit-format.ts       sentence / tone / actor for a row
src/features/platform/components/
  audit-panel.tsx                           table (md+), cards (< md), details dialog
  audit-toolbar.tsx                         search · Actor filter · Export
src/app/ops/(console)/settings/audit/page.tsx

src/features/staff-alerts/
  types.ts  api.ts  format.ts  hooks.ts  use-now.ts
  components/notification-bell.tsx          bell + popover (sheet on phones)
  components/alert-item.tsx                 one row, shared
  components/alerts-feed.tsx                full page list + Mark all read
src/app/ops/(console)/notifications/page.tsx
```

Changed: `top-nav.tsx` (bell), `nav.ts` (+ Audit log), `settings/page.tsx`
(redirect; "last edited by" now uses `actor_name`), `platform/types.ts`,
`platform/queries.ts`, and the BFF route (passive requests don't re-stamp the
session cookie — gap N3).

Permissions: `purchase_orders` added to `PERMISSION_AREAS`; the
`moq_action` and `po_overdue` alert rows in My notifications are gated on it
(were `shipments`). PO pages and the PO nav item still gate on `shipments`.

## Behaviour worth knowing

- **Polling.** The bell asks `ops/me/alerts/summary/` every 60 s, only while
  the tab is visible, and on focus. It stops for the page load on any 4xx.
  Polls carry `X-Passive-Request: 1` so they don't keep an idle session alive.
- **Mark all read** sends the newest alert *shown* as `before`, so an alert
  that lands mid-click stays unread.
- **Read state is shared** between the popover and the page (one React Query
  cache); marking read is optimistic and rolls back on failure.
- **Relative times** ("18m ago", "yesterday") follow the viewer's local
  calendar.

## Trying it before the backend lands

Point the bell at fixtures by answering these in any mock server behind the
BFF: `GET ops/me/alerts/summary/` → `{"unread": 2, "latest_at": "…"}` and
`GET ops/me/alerts/` → `{"next": null, "previous": null, "results": [...]}`
using the `StaffAlert` shape in `staff-alerts/types.ts`.

## Tests

`bun run test` — `staff-alerts/format.test.ts`, `platform/audit-format.test.ts`,
`ops/targets.test.ts`, `auth/permissions.test.ts`, two new cases in
`ops/nav.test.ts` and one in `staff-account/staff-account.test.ts`.
