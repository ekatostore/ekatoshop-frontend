"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

import { moveLegacyKey } from "./legacy-keys";

/**
 * Long-form drafts that must survive a reload or an accidental navigation:
 * the campaign create/edit form (product, MOQ, tiers, deadline, images) and
 * the buyer's join sheet (quantity, address, payment method) before checkout.
 *
 * Keyed by entity id so editing two campaigns in two tabs stays separate.
 * `clear` runs on a successful submit - nothing here is a source of truth.
 */
export interface CampaignDraft {
  product?: string;
  category?: string;
  supplier?: string;
  moqTarget?: number;
  deadline?: string;
  tiers?: { minUnits: number; price: number }[];
  images?: string[];
  updatedAt?: number;
}

export interface JoinDraft {
  campaignId: string;
  quantity: number;
  addressId?: string;
  paymentMethodId?: string;
  useWallet?: boolean;
  updatedAt?: number;
}

interface DraftState {
  campaigns: Record<string, CampaignDraft>;
  joins: Record<string, JoinDraft>;
  patchCampaign: (key: string, patch: CampaignDraft) => void;
  clearCampaign: (key: string) => void;
  patchJoin: (campaignId: string, patch: Partial<JoinDraft>) => void;
  clearJoin: (campaignId: string) => void;
  hasDraft: (key: string) => boolean;
}

// Saved under the old brand before the rename - carry it over before hydrating.
moveLegacyKey("ekatoshop.drafts", "ekatostore.drafts");

export const useDraftStore = create<DraftState>()(
  persist(
    (set, get) => ({
      campaigns: {},
      joins: {},

      patchCampaign: (key, patch) =>
        set((s) => ({
          campaigns: {
            ...s.campaigns,
            [key]: { ...s.campaigns[key], ...patch, updatedAt: Date.now() },
          },
        })),

      clearCampaign: (key) =>
        set((s) => {
          const campaigns = { ...s.campaigns };
          delete campaigns[key];
          return { campaigns };
        }),

      patchJoin: (campaignId, patch) =>
        set((s) => ({
          joins: {
            ...s.joins,
            [campaignId]: {
              campaignId,
              quantity: 1,
              ...s.joins[campaignId],
              ...patch,
              updatedAt: Date.now(),
            },
          },
        })),

      clearJoin: (campaignId) =>
        set((s) => {
          const joins = { ...s.joins };
          delete joins[campaignId];
          return { joins };
        }),

      hasDraft: (key) => Boolean(get().campaigns[key]),
    }),
    {
      name: "ekatostore.drafts",
      version: 1,
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
