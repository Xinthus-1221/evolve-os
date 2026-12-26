"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { DarkStyleId } from "@/lib/constants";

interface UIState {
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  darkStyle: DarkStyleId;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setMobileNavOpen: (open: boolean) => void;
  setDarkStyle: (style: DarkStyleId) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      mobileNavOpen: false,
      darkStyle: "aurora",
      toggleSidebar: () =>
        set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
      setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
      setDarkStyle: (darkStyle) => {
        if (typeof document !== "undefined") {
          document.documentElement.dataset.darkStyle = darkStyle;
        }
        set({ darkStyle });
      },
    }),
    {
      name: "evolve-os-ui",
      partialize: (state) => ({
        sidebarCollapsed: state.sidebarCollapsed,
        darkStyle: state.darkStyle,
      }),
    }
  )
);
