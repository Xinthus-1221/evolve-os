"use client";

import { create } from "zustand";

interface FocusState {
  active: boolean;
  running: boolean;
  dialogOpen: boolean;
  label: string;
  totalSeconds: number;
  secondsLeft: number;
  setDialogOpen: (open: boolean) => void;
  startSession: (label: string, totalSeconds: number) => void;
  toggleRunning: () => void;
  resetSession: () => void;
  stopSession: () => void;
  tick: () => boolean; // returns true when session just hit 0
}

export const useFocusStore = create<FocusState>((set, get) => ({
  active: false,
  running: false,
  dialogOpen: false,
  label: "",
  totalSeconds: 25 * 60,
  secondsLeft: 25 * 60,
  setDialogOpen: (dialogOpen) => set({ dialogOpen }),
  startSession: (label, totalSeconds) =>
    set({
      active: true,
      running: true,
      label: label.trim() || "Deep Focus",
      totalSeconds,
      secondsLeft: totalSeconds,
    }),
  toggleRunning: () => set((s) => ({ running: !s.running })),
  resetSession: () =>
    set((s) => ({ running: false, secondsLeft: s.totalSeconds })),
  stopSession: () =>
    set({
      active: false,
      running: false,
      secondsLeft: 0,
    }),
  tick: () => {
    const { running, secondsLeft } = get();
    if (!running || secondsLeft <= 0) return false;
    if (secondsLeft <= 1) {
      set({ running: false, secondsLeft: 0 });
      return true;
    }
    set({ secondsLeft: secondsLeft - 1 });
    return false;
  },
}));

export function formatCountdown(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${String(h).padStart(2, "0")}:${mm}:${ss}` : `${mm}:${ss}`;
}
