import { create } from "zustand";
import type { CompanionAnimationState, CompanionExpression, CompanionOutfitId } from "@/types";
import { useThemeStore } from "@/stores/themeStore";
import { useSettingsStore } from "@/stores/settingsStore";
import { getTheme } from "@/themes";

interface CompanionState {
  animationState: CompanionAnimationState;
  /** True once idle timeout has fired and Felix has sat down / is dozing. */
  isDrowsy: boolean;
  isAsleep: boolean;
  isDragging: boolean;
  panelOpen: boolean;
  outfit: CompanionOutfitId;
  expression: CompanionExpression;
  setAnimationState: (s: CompanionAnimationState) => void;
  setDrowsy: (v: boolean) => void;
  setAsleep: (v: boolean) => void;
  setDragging: (v: boolean) => void;
  setPanelOpen: (v: boolean) => void;
  setOutfit: (o: CompanionOutfitId) => void;
  setExpression: (e: CompanionExpression) => void;
  wake: () => void;
}

export const useCompanionStore = create<CompanionState>((set) => ({
  animationState: "idle",
  isDrowsy: false,
  isAsleep: false,
  isDragging: false,
  panelOpen: false,
  outfit: "default",
  expression: "calm",

  setAnimationState: (s) => set({ animationState: s }),
  setDrowsy: (v) => set({ isDrowsy: v }),
  setAsleep: (v) => set({ isAsleep: v }),
  setDragging: (v) => set({ isDragging: v }),
  setPanelOpen: (v) => set({ panelOpen: v }),
  setOutfit: (o) => set({ outfit: o }),
  setExpression: (e) => set({ expression: e }),
  wake: () => set({ isDrowsy: false, isAsleep: false, animationState: "surprised" }),
}));

/** Resolves the outfit Felix should actually be wearing right now: the
 * user's explicit override if they set one, otherwise whatever the active
 * theme dresses him in. */
function deriveOutfit(): CompanionOutfitId {
  const override = useSettingsStore.getState().settings.companionOutfit;
  if (override !== "auto") return override;
  return getTheme(useThemeStore.getState().themeId).companionOutfit;
}

function syncOutfitFromThemeAndSettings() {
  useCompanionStore.getState().setOutfit(deriveOutfit());
}

// Keep Felix's rendered outfit in sync with both the active theme (so
// `theme.companionOutfit`, previously dead data nothing ever read, actually
// takes effect) and any explicit user override, and keep his resting
// expression in sync with the user's saved preference. Subscribing here
// (rather than having settingsStore/themeStore reach into this store)
// avoids a circular import, since neither of those stores needs to know
// this one exists.
useThemeStore.subscribe((state, prev) => {
  if (state.themeId !== prev.themeId) syncOutfitFromThemeAndSettings();
});
useSettingsStore.subscribe((state, prev) => {
  if (state.settings.companionOutfit !== prev.settings.companionOutfit) {
    syncOutfitFromThemeAndSettings();
  }
  if (state.settings.companionExpression !== prev.settings.companionExpression) {
    useCompanionStore.getState().setExpression(state.settings.companionExpression);
  }
});
