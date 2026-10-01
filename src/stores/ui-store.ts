"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

import { moveLegacyKey } from "./legacy-keys";

/**
 * Chrome-level UI state: console drawer, sidebar density, and the buyer's
 * bottom-nav tab memory. Ephemeral bits (drawer) live in memory; preferences
 * are persisted under one key so a reload lands the user where they were.
 */
type Density = "comfortable" | "compact";

interface UiState {
  /* Ephemeral */
  drawerOpen: boolean;
  commandOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  toggleCommand: (open?: boolean) => void;
  /** How many <OpsPageBar>s are mounted - the top nav hides its default breadcrumb when >0. */
  pageBars: number;
  /** A page bar with several actions asks the top nav to shrink search to an icon. */
  compactSearch: boolean;
  mountPageBar: (opts?: { compactSearch?: boolean }) => () => void;

  /* Persisted preferences */
  density: Density;
  sidebarCollapsed: boolean;
  lastOpsArea: string | null;
  setDensity: (density: Density) => void;
  toggleSidebar: () => void;
  setLastOpsArea: (href: string) => void;
}

// Saved under the old brand before the rename - carry it over before hydrating.
moveLegacyKey("ekatoshop.ui", "ekatostore.ui");

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      drawerOpen: false,
      commandOpen: false,
      openDrawer: () => set({ drawerOpen: true }),
      closeDrawer: () => set({ drawerOpen: false }),
      toggleCommand: (open) => set((s) => ({ commandOpen: open ?? !s.commandOpen })),
      pageBars: 0,
      compactSearch: false,
      mountPageBar: (opts) => {
        set((s) => ({ pageBars: s.pageBars + 1, compactSearch: Boolean(opts?.compactSearch) }));
        return () => set((s) => ({ pageBars: Math.max(0, s.pageBars - 1), compactSearch: false }));
      },

      density: "comfortable",
      sidebarCollapsed: false,
      lastOpsArea: null,
      setDensity: (density) => set({ density }),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setLastOpsArea: (href) => set({ lastOpsArea: href }),
    }),
    {
      name: "ekatostore.ui",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Never persist transient overlay state - a reload should not reopen a drawer.
      partialize: (s) => ({
        density: s.density,
        sidebarCollapsed: s.sidebarCollapsed,
        lastOpsArea: s.lastOpsArea,
      }),
    },
  ),
);

/** Row padding for tables, driven by the density preference. */
export const densityClass = (density: Density) =>
  density === "compact" ? "py-1.5" : "py-2.5";
