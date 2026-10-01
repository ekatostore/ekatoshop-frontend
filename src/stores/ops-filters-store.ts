"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

import { moveLegacyKey } from "./legacy-keys";

/**
 * Filter memory for the console list screens. The URL stays the source of
 * truth for the *current* view (shareable, back-button safe); this store
 * remembers what a staff member last had applied so returning to Orders from
 * an order detail doesn't dump them back on an unfiltered list.
 *
 * Also holds saved views - the "Saved filters" affordance in the wireframes.
 */
type Area = "orders" | "campaigns" | "refunds" | "shipments" | "customers" | "catalog";

export interface SavedView {
  id: string;
  name: string;
  area: Area;
  query: string;
}

interface OpsFiltersState {
  last: Partial<Record<Area, string>>;
  views: SavedView[];
  remember: (area: Area, query: string) => void;
  recall: (area: Area) => string | undefined;
  saveView: (view: Omit<SavedView, "id">) => string;
  removeView: (id: string) => void;
  viewsFor: (area: Area) => SavedView[];
}

// Saved under the old brand before the rename - carry it over before hydrating.
moveLegacyKey("ekatoshop.ops-filters", "ekatostore.ops-filters");

export const useOpsFiltersStore = create<OpsFiltersState>()(
  persist(
    (set, get) => ({
      last: {},
      views: [],

      remember: (area, query) => set((s) => ({ last: { ...s.last, [area]: query } })),
      recall: (area) => get().last[area],

      saveView: (view) => {
        const id = `${view.area}-${Date.now().toString(36)}`;
        set((s) => ({ views: [...s.views, { ...view, id }] }));
        return id;
      },

      removeView: (id) => set((s) => ({ views: s.views.filter((v) => v.id !== id) })),
      viewsFor: (area) => get().views.filter((v) => v.area === area),
    }),
    {
      name: "ekatostore.ops-filters",
      version: 1,
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
