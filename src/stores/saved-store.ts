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
  /** Signed in? null until the first load answers (a 401 means signed out). */
  authed: boolean | null;
  /**
   * Load the buyer's whole saved list once per visit (all pages - the API pages
   * by 25). Called by the first SaveButton on a page, so list cards know what's
   * saved without every page fetching it; pages without save buttons never ask.
   */
  ensureLoaded: () => Promise<void>;
  /** Seed from the server payload on first render of a list or detail page. */
  hydrate: (map: Record<string, string>) => void;
  isSaved: (campaignId: string) => boolean;
  isPending: (campaignId: string) => boolean;
  count: () => number;
  toggle: (campaignId: string) => Promise<boolean>;
}

let loading: Promise<void> | null = null;

export const useSavedStore = create<SavedState>((set, get) => ({
  ids: {},
  pending: {},
  authed: null,

  ensureLoaded: () => {
    loading ??= (async () => {
      const map: Record<string, string> = {};
      try {
        for (let page = 1; page <= 20; page += 1) {
          const data = (await unwrap(api.GET("/api/v1/shop/saved/", { params: { query: { page } } }))) as {
            results?: Array<{ id: string; campaign: string }>;
            next?: string | null;
          };
          for (const row of data.results ?? []) map[row.campaign] = row.id;
          if (!data.next) break;
        }
        set((s) => ({ authed: true, ids: { ...map, ...s.ids } }));
      } catch (error) {
        const status = (error as { status?: number }).status;
        if (status === 401 || status === 403) set({ authed: false });
        else loading = null;   // a network blip: let the next button try again
      }
    })();
    return loading;
  },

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
