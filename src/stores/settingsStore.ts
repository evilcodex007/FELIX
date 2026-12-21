import { create } from "zustand";
import { DEFAULT_SETTINGS, type AppSettings } from "@/types";
import { loadSettings, saveSettings } from "@/services/db";
import { setCompanionVisible } from "@/services/system";
import { useThemeStore } from "./themeStore";
import { ROOM_REGISTRY, applyRoomPaletteToDocument } from "@/desktop/room/roomBackgrounds";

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
      applyRoomPaletteToDocument(ROOM_REGISTRY[settings.activeRoom]);
      setCompanionVisible(settings.companionEnabled).catch((err) =>
        console.error("Failed to sync companion visibility on startup", err)
      );
    } catch (err) {
      console.error("Failed to load settings from SQLite, using defaults", err);
      set({ settings: DEFAULT_SETTINGS, loaded: true });
      useThemeStore.getState().initFromSettings(DEFAULT_SETTINGS.activeTheme);
      applyRoomPaletteToDocument(ROOM_REGISTRY[DEFAULT_SETTINGS.activeRoom]);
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
    if (patch.activeTheme || patch.activeRoom) {
      // Room colors override the seasonal theme's palette, so re-apply them
      // whenever either changes (a theme switch alone would otherwise wipe
      // the active room's override back to the theme's own colors).
      applyRoomPaletteToDocument(ROOM_REGISTRY[next.activeRoom]);
    }
    if (patch.companionEnabled !== undefined) {
      try {
        await setCompanionVisible(patch.companionEnabled);
      } catch (err) {
        console.error("Failed to toggle companion window visibility", err);
      }
    }
  },
}));
