import { create } from "zustand";
import type { ThemeId } from "@/types";
import { applyThemeToDocument, getTheme } from "@/themes";
import { setActiveTheme as persistActiveTheme } from "@/services/db";

interface ThemeState {
  themeId: ThemeId;
  /** True while the user has a Settings/Theme panel open — the automatic
   * seasonal scheduler must never switch themes out from under an edit. */
  editingLocked: boolean;
  setTheme: (id: ThemeId, opts?: { persist?: boolean }) => Promise<void>;
  initFromSettings: (id: ThemeId) => void;
  setEditingLocked: (locked: boolean) => void;
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  themeId: "christmas",
  editingLocked: false,

  initFromSettings: (id) => {
    set({ themeId: id });
    applyThemeToDocument(getTheme(id));
  },

  setTheme: async (id, opts = { persist: true }) => {
    if (get().editingLocked) return;
    set({ themeId: id });
    applyThemeToDocument(getTheme(id));
    if (opts.persist) {
      try {
        await persistActiveTheme(id);
      } catch (err) {
        console.error("Failed to persist active theme", err);
      }
    }
  },

  setEditingLocked: (locked) => set({ editingLocked: locked }),
}));
