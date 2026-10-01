# State management — zustand

Added `zustand@^5` and a store layer at `src/stores/`. Nothing that was already
working was moved into it; the split is deliberate.

## Scope rule

| State | Owner | Why |
|---|---|---|
| Server data (campaigns, orders, ledger) | RSC fetches / React Query | One cache, revalidation, no mirror to go stale |
| The current view (filters, page, tab) | the URL | Shareable, back-button safe, server-rendered |
| Chrome, selection, drafts, optimistic writes | **zustand** | Several components need the same answer at once |

A store is the right home only when two or more components that don't share a
parent need the same value. Anything a single component owns stays `useState`.

## Stores

| File | Holds | Persisted |
|---|---|---|
| `ui-store.ts` | Console drawer, command palette flag, sidebar collapse, table density, last ops area | Preferences only — never the drawer |
| `saved-store.ts` | campaignId → saved-record id, per-campaign pending, optimistic toggle with rollback | No (server truth) |
| `selection-store.ts` | Bulk row selection per scope (orders, refunds, shipments, POs, participants) | No |
| `draft-store.ts` | Campaign create/edit draft and the buyer's join-sheet draft, keyed by id | Yes |
| `ops-filters-store.ts` | Last-applied query per console area + saved views | Yes |

Persisted stores use `persist` + `createJSONStorage(() => localStorage)`,
namespace their key as `ekatostore.<slice>`, and carry a `version` so a shape
change can migrate rather than throw away a draft.

## Wired in this pass

- **`ops-shell.tsx`** — drawer state moved from local `useState` to
  `useUiStore`, so the header button, the scrim and the nav links act on one
  flag; a route change closes the drawer and records the area.
- **`save-button.tsx`** — bookmarking now goes through `useSavedStore`.
  Previously each button owned its own state, so saving from a grid card left
  the same campaign's detail page showing an unsaved icon until a refresh. The
  flip is optimistic and rolls back on a rejected call.
- **`order-filters.tsx`** — records the applied query in `useOpsFiltersStore`
  (the URL still drives the view).

## Selectors, not whole stores

Always subscribe with a selector — `useUiStore((s) => s.drawerOpen)` — so a
component re-renders only when its own slice changes. Reading the whole store
(`useUiStore()`) subscribes to every field.

## Not in a store, on purpose

Auth/session (httpOnly cookie, read server-side), theme (`ThemeProvider` owns
the `.dark` class), checkout idempotency keys (`features/checkout/storage.ts`
— deliberately survives independently of any React state), toasts (`sonner`).
