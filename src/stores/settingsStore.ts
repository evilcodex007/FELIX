import { create } from "zustand";
import { DEFAULT_SETTINGS, type AppSettings } from "@/types";
import { loadSettings, saveSettings } from "@/services/db";
import { useThemeStore } from "./themeStore";

interface SettingsState {
  settings: AppSettings;
  loaded: boolean;
  hydrate: () => Promise<void>;
  update: (patch: Partial<AppSettings>) => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: DEFAULT_SETTINGS,
  loaded: false,

  hydrate: async () => {
    try {
      const settings = await loadSettings();
      set({ settings, loaded: true });
      useThemeStore.getState().initFromSettings(settings.activeTheme);
    } catch (err) {
      console.error("Failed to load settings from SQLite, using defaults", err);
      set({ settings: DEFAULT_SETTINGS, loaded: true });
      useThemeStore.getState().initFromSettings(DEFAULT_SETTINGS.activeTheme);
    }
  },

  update: async (patch) => {
    const next = { ...get().settings, ...patch };
    set({ settings: next });
    try {
      await saveSettings(next);
    } catch (err) {
      console.error("Failed to persist settings", err);
    }
    if (patch.activeTheme) {
      await useThemeStore.getState().setTheme(patch.activeTheme, { persist: false });
    }
  },
}));
