"use client";

import { create } from "zustand";

/**
 * Row selection for the bulk-action bars in the wireframes - master orders,
 * refund queue, PO lines, shipment batches. Keyed by scope so two tables on
 * one screen never clobber each other, and cleared when the filter or page
 * changes (the action bar must never act on rows the user can no longer see).
 */
type Scope = "orders" | "refunds" | "shipments" | "purchase-orders" | "participants";

interface SelectionState {
  selected: Record<Scope, string[]>;
  toggle: (scope: Scope, id: string) => void;
  setAll: (scope: Scope, ids: string[]) => void;
  clear: (scope: Scope) => void;
  isSelected: (scope: Scope, id: string) => boolean;
  count: (scope: Scope) => number;
}

const empty: Record<Scope, string[]> = {
  orders: [],
  refunds: [],
  shipments: [],
  "purchase-orders": [],
  participants: [],
};

export const useSelectionStore = create<SelectionState>((set, get) => ({
  selected: empty,

  toggle: (scope, id) =>
    set((s) => {
      const current = s.selected[scope];
      const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
      return { selected: { ...s.selected, [scope]: next } };
    }),

  setAll: (scope, ids) => set((s) => ({ selected: { ...s.selected, [scope]: ids } })),
  clear: (scope) => set((s) => ({ selected: { ...s.selected, [scope]: [] } })),
  isSelected: (scope, id) => get().selected[scope].includes(id),
  count: (scope) => get().selected[scope].length,
}));
