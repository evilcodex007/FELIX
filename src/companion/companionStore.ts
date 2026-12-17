import { create } from "zustand";
import type { CompanionAnimationState } from "@/types";

interface CompanionState {
  animationState: CompanionAnimationState;
  /** True once idle timeout has fired and Felix has sat down / is dozing. */
  isDrowsy: boolean;
  isAsleep: boolean;
  isDragging: boolean;
  isMovingToTarget: boolean;
  panelOpen: boolean;
  outfit: string;
  setAnimationState: (s: CompanionAnimationState) => void;
  setDrowsy: (v: boolean) => void;
  setAsleep: (v: boolean) => void;
  setDragging: (v: boolean) => void;
  setMovingToTarget: (v: boolean) => void;
  setPanelOpen: (v: boolean) => void;
  setOutfit: (o: string) => void;
  wake: () => void;
}

export const useCompanionStore = create<CompanionState>((set) => ({
  animationState: "idle",
  isDrowsy: false,
  isAsleep: false,
  isDragging: false,
  isMovingToTarget: false,
  panelOpen: false,
  outfit: "christmas-sweater",

  setAnimationState: (s) => set({ animationState: s }),
  setDrowsy: (v) => set({ isDrowsy: v }),
  setAsleep: (v) => set({ isAsleep: v }),
  setDragging: (v) => set({ isDragging: v }),
  setMovingToTarget: (v) => set({ isMovingToTarget: v }),
  setPanelOpen: (v) => set({ panelOpen: v }),
  setOutfit: (o) => set({ outfit: o }),
  wake: () => set({ isDrowsy: false, isAsleep: false, animationState: "surprised" }),
}));
