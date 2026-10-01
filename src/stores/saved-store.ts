"use client";

import { create } from "zustand";

import { api, unwrap } from "@/lib/api/client";

/**
 * Saved-campaign state, shared by every SaveButton on the page plus the Saved
 * list and the bottom-nav badge. Previously each button owned its own
 * useState, so bookmarking from a card left the same campaign's detail page
 * showing an unsaved icon until a refresh.
 *
 * Optimistic: the icon flips immediately and rolls back if the BFF rejects.
 */
interface SavedState {
  /** campaignId → saved-record id (needed for DELETE). */
  ids: Record<string, string>;
  pending: Record<string, boolean>;
  /** Seed from the server payload on first render of a list or detail page. */
  hydrate: (map: Record<string, string>) => void;
  isSaved: (campaignId: string) => boolean;
  isPending: (campaignId: string) => boolean;
  count: () => number;
  toggle: (campaignId: string) => Promise<boolean>;
}

export const useSavedStore = create<SavedState>((set, get) => ({
  ids: {},
  pending: {},

  hydrate: (map) => set((s) => ({ ids: { ...map, ...s.ids } })),

  isSaved: (campaignId) => Boolean(get().ids[campaignId]),
  isPending: (campaignId) => Boolean(get().pending[campaignId]),
  count: () => Object.keys(get().ids).length,

  toggle: async (campaignId) => {
    const existing = get().ids[campaignId];
    const optimistic = { ...get().ids };
    if (existing) delete optimistic[campaignId];
    else optimistic[campaignId] = "optimistic";

    set((s) => ({ ids: optimistic, pending: { ...s.pending, [campaignId]: true } }));

    try {
      if (existing && existing !== "optimistic") {
        await unwrap(api.DELETE("/api/v1/shop/saved/{id}/", { params: { path: { id: existing } } }));
      } else {
        const created = (await unwrap(
          api.POST("/api/v1/shop/saved/", { body: { campaign: campaignId } }),
        )) as { id: string };
        set((s) => ({ ids: { ...s.ids, [campaignId]: created.id } }));
      }
      return !existing;
    } catch (error) {
      // Roll back to the pre-click truth.
      set((s) => {
        const ids = { ...s.ids };
        if (existing) ids[campaignId] = existing;
        else delete ids[campaignId];
        return { ids };
      });
      throw error;
    } finally {
      set((s) => {
        const pending = { ...s.pending };
        delete pending[campaignId];
        return { pending };
      });
    }
  },
}));
