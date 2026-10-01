# Design pass 4 — Settings, admin users, import/export, My account

Backend gaps: `docs/API-GAPS-SETTINGS-ADMIN.md`.

## Screens → files
| Screen | Route / entry | Files |
|---|---|---|
| Settings — Campaigns, Refunds, Money, Tax & duty, Notifications | `/ops/settings?tab=…` | `features/platform/settings/*` (keys registry, shell, fields, 5 tabs), `app/ops/(console)/settings/page.tsx` |
| Refund policy — Twi translation | Refunds tab → Add Twi translation | `settings/refunds-tab.tsx` |
| Add payment method | Money tab → + Add method | `settings/money-tab.tsx`, `payment-types.ts`, `payment-actions.ts` |
| Edit duty class | Tax & duty tab → a class | `settings/tax-tab.tsx`, `duty.ts` |
| Admin users + Invite staff | `/ops/settings/users` | `platform/components/staff-admin.tsx`, `platform/staff.ts`, `settings/users/page.tsx` |
| Role permissions | `/ops/settings/roles/[id]` | `platform/roles.ts`, `platform/components/role-matrix.tsx` |
| Export orders | Master orders → Export | `ops-orders/components/export-orders-dialog.tsx` |
| Bulk import (3 steps) | Catalog → Bulk import | `catalog/import-wizard.ts`, `catalog/components/bulk-import-dialog.tsx` |
| My account — Profile & security, backup codes | `/ops/account` | `staff-account/components/profile-security.tsx`, `account-frame.tsx` |
| My notifications (new design) | `/ops/account?tab=notifications` | `staff-account/components/my-notifications.tsx`, `notification-prefs.ts` |
| Sessions (new design) | `/ops/account?tab=sessions` | `staff-account/components/sessions-tab.tsx`, `ua.ts` |

## Behaviour notes
- Settings Save sends only changed keys per group (`PUT platform/settings/{group}/`) plus template channel changes from the trigger matrix. Keys the backend schema doesn't know are listed under each tab.
- The old views remain: `?tab=channels|audit|data|advanced` (linked under the settings card); `?tab=roles` redirects to Admin users.
- Role matrix: create/edit/approve imply view; refunds create/edit/approve and ledger approve are locked for non-Owner/Finance roles; the legacy one-level-per-area `permissions` is still sent alongside `permissions_matrix`.
- My account renders from `auth/staff/me` + `auth/staff/sessions` when `ops/me/account` isn't live. Sign-out uses the real session endpoints.

## Removed
`platform/components/roles-panel.tsx`, `settings-tabs.tsx`, `staff-account/components/staff-account-view.tsx`, `catalog/import-csv.ts`, `bulkImportProducts` / `ImportRow`.

## Tests
`platform/settings/settings.test.ts`, `platform/roles.test.ts`, `catalog/import-wizard.test.ts`, `staff-account/staff-account.test.ts`; `ops/nav.test.ts` updated.

## Upgrading an existing checkout
Unzipping over your project does not delete files removed in earlier passes, and some of them no longer typecheck. Run once from the project root:

    powershell -ExecutionPolicy Bypass -File scripts/remove-stale-files.ps1

It deletes those files and clears `.next`.
