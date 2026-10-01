/**
 * Zustand stores. Scope rule for this codebase:
 *
 *   Server data      → React Query / RSC fetches (never mirrored into a store)
 *   Current view     → the URL (filters, pagination, tabs - shareable)
 *   Cross-component  → these stores (chrome, selection, drafts, optimistic saves)
 *
 * Every store is created in a "use client" module and read through hooks, so
 * Server Components stay untouched. Persisted stores namespace their key with
 * `ekatostore.` and carry a `version` for future migrations.
 */
export { useUiStore, densityClass } from "./ui-store";
export { useSavedStore } from "./saved-store";
export { useSelectionStore } from "./selection-store";
export { useDraftStore, type CampaignDraft, type JoinDraft } from "./draft-store";
export { useOpsFiltersStore, type SavedView } from "./ops-filters-store";
