# Phase 2 — App shells + shared UI kit

Both application shells (customer shop, ops console) and the shared component
kit the rest of the build sits on. Depends on Phase 0 (primitives, API layer,
tokens), the Phase 0 patch (sessions), and Phase 1 (auth actions +
`staff-session` / `permissions`).

Verified: every file parses. Framework-agnostic type-checking was done in the
phases that own the logic (`permissions`, `redirect`, formatters); the shell and
kit files are React/Next and get checked once installed — the steps below cover
that.

## What's in it

### Shared UI kit (`src/components/ui/`)
Added on top of the Phase 0 primitives, and re-exported from the same barrel:
`Card`, `Avatar`, `CountBadge`, `Skeleton`, `EmptyState`, `Stat`, `DataList`,
`PageHeader`, `Table` (+ `TableScroll/THead/TBody/Tr/Th/Td`), `Tabs`, `Dialog`
(modal + bottom-`sheet`), `Menu` (+ `MenuItem/Label/Separator`), `Select`,
`Textarea`, `Switch`, `Pagination`.

Two deliberate platform choices: `Dialog` is built on the native `<dialog>`, so
focus-trapping, the top layer, Escape and background-inert come from the browser
rather than a JS trap; `Menu` is a light controlled dropdown (outside-click +
Escape), not a full ARIA menu — reach for Radix/base-ui if a screen needs
roving focus.

### Navigation (`src/components/nav/`)
`NavItem` (sidebar row) and `TabBarItem` (bottom-bar cell), both client so they
resolve the active route off `usePathname`. `UserMenu` wraps the avatar dropdown
and runs the matching logout Server Action.

### Customer shell (`app/(shop)/`)
`layout.tsx` fetches an **optional** `me` (`getCustomerMe` → null when browsing
signed-out) and renders `ShopHeader` + `ShopBottomNav`. Header: brand, desktop
nav, search (routes to Browse), notifications, and either the account menu or a
Sign-in button. Mobile gets the five-tab bottom bar. Placeholder pages for Home,
Browse, Saved, Orders, Notifications, Support; a real **Account** page proves
the signed-in path (profile card from `customer/me`, guards to `/login`).

### Ops console (`app/ops/(console)/`)
`layout.tsx` calls `requireStaffMe()` (dead cookie → `/ops/session-expired`) and
passes only serializable data — name, role, **visible-area slugs**, superuser
flag — into the client `OpsShell`. The shell imports the nav data (with its
icons) itself and filters it, so a Warehouse role sees Fulfillment but not
Ledger. Fixed sidebar on desktop, slide-in drawer on mobile. Dashboard home +
one gated page per area (`guardArea(area)` → `/ops/no-access` on 403).

### Dev gallery
`/dev/ui` exercises every new component in both viewports; 404s in production.

## How the gating fits together

```
requireStaffMe()          // layout: 401 → /ops/session-expired
  → visibleAreas(me)      // which sidebar items render
guardArea("ledger_finance")   // page: 403 → /ops/no-access, returns `me`
  → can(me, "campaigns", "create")   // page: hide/show a create button
```

Session-death and per-area denial are separated on purpose: the layout proves
the session once; each page asserts its own area. Money movement stays the
role-gated `canMoveMoney(me)`, never the tri-state matrix.

The customer side is the opposite posture: the shell is happy with no session
(public browsing), and the individual protected routes (`/account`, `/orders`,
…) are gated — by the Phase 0 route gate optimistically, and by a real check in
the page where it matters.

## Verify (once installed)

```bash
bun run typecheck && bun run lint && bun dev
```

1. `/dev/ui` — every component at 390px and 1180px; open the dialog and the
   sheet, the menu closes on outside-click/Escape, the switch and pager work.
2. Signed out: `/` shows the shop with a Sign-in button and the mobile tab bar;
   `/account` bounces to `/login?next=%2Faccount`. Sign in → header shows the
   account menu, `/account` renders your profile, Sign out returns you to `/`.
3. `/ops` as a superuser → all nav items; the mobile hamburger opens the drawer.
   As a limited role → only permitted items; visiting a disallowed area URL
   directly → `/ops/no-access`. Sign out → `/ops/login`.

## Notes

- Nav links point at routes that arrive in later phases; the placeholder pages
  keep every destination live now (no dead 404s), and later phases replace the
  page bodies, not the shells.
- Nothing type-checks against the real API until `bun run api:types` — the
  `customer/me` and `staff/me` reads are written to the contract but the
  generated `schema.d.ts` is still the placeholder.

## Next

Phase 3 — customer discovery: the campaign feed, category browse, and the
campaign detail page, filling the shop shell's Home/Browse/Saved routes.
