import { create } from "zustand";
import type { AppId, ManagedWindow, Rect } from "@/types";
import { APP_REGISTRY } from "@/modules/registry";
import {
  closeWindowState,
  loadClosedWindowRects,
  loadWindowStates,
  saveWindowState,
  type PersistedWindowState,
} from "@/services/db";
import { emitCompanionReaction, reactionForAppOpen } from "@/services/companionBridge";

let zCounter = 10;
let cascadeOffset = 0;

// App IDs that have been closed before, mapped to the rect they were last
// seen at — populated during hydrate() and consulted by open() so
// reopening an app restores where the user left it instead of always
// re-cascading a fresh position.
let lastRectByApp = new Map<AppId, Rect>();

function nextInstanceId(): string {
  return `win_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function clampToScreen(rect: Rect): Rect {
  const screenW = window.innerWidth || 1280;
  const screenH = window.innerHeight || 800;
  const width = Math.min(rect.width, screenW - 48);
  const height = Math.min(rect.height, screenH - 48);
  const x = Math.min(Math.max(rect.x, 24), Math.max(24, screenW - width - 24));
  const y = Math.min(Math.max(rect.y, 24), Math.max(24, screenH - height - 24));
  return { x, y, width, height };
}

function cascadedRect(width: number, height: number): Rect {
  const screenW = window.innerWidth || 1280;
  const screenH = window.innerHeight || 800;
  const step = 32;
  cascadeOffset = (cascadeOffset + 1) % 8;
  const baseX = Math.max(24, (screenW - width) / 2);
  const baseY = Math.max(24, (screenH - height) / 2 - 20);
  return clampToScreen({
    x: baseX + cascadeOffset * step,
    y: baseY + cascadeOffset * step,
    width,
    height,
  });
}

interface WindowState {
  windows: ManagedWindow[];
  hydrated: boolean;
  hydrate: () => Promise<void>;
  open: (appId: AppId) => string;
  close: (instanceId: string) => void;
  focus: (instanceId: string) => void;
  minimize: (instanceId: string) => void;
  restore: (instanceId: string) => void;
  toggleMaximize: (instanceId: string) => void;
  updateRect: (instanceId: string, rect: Rect, opts?: { persist?: boolean }) => void;
  bringToFrontAndFocus: (instanceId: string) => void;
}

function persist(win: ManagedWindow) {
  saveWindowState(win).catch((err) => console.error("Failed to persist window state", err));
}

export const useWindowStore = create<WindowState>((set, get) => ({
  windows: [],
  hydrated: false,

  hydrate: async () => {
    try {
      const [persisted, closedRects] = await Promise.all([
        loadWindowStates(),
        loadClosedWindowRects().catch((err) => {
          console.error("Failed to load closed window rects", err);
          return [] as PersistedWindowState[];
        }),
      ]);
      lastRectByApp = new Map(
        closedRects.map((w) => [
          w.appId as AppId,
          { x: w.x, y: w.y, width: w.width, height: w.height },
        ])
      );
      const windows: ManagedWindow[] = persisted
        .filter((w) => APP_REGISTRY[w.appId as AppId])
        .map((w: PersistedWindowState, idx) => ({
          instanceId: w.instanceId,
          appId: w.appId as AppId,
          title: APP_REGISTRY[w.appId as AppId].title,
          rect: { x: w.x, y: w.y, width: w.width, height: w.height },
          restoreRect: null,
          zIndex: 10 + idx,
          minimized: w.minimized,
          maximized: w.maximized,
          focused: false,
        }));
      zCounter = 10 + windows.length;
      set({ windows, hydrated: true });
    } catch (err) {
      console.error("Failed to load persisted window states, starting fresh", err);
      set({ windows: [], hydrated: true });
    }
  },

  open: (appId) => {
    const def = APP_REGISTRY[appId];
    // Dock behavior: clicking an app that's already open focuses/restores it
    // instead of spawning a duplicate window.
    const existing = get().windows.find((w) => w.appId === appId);
    if (existing) {
      get().bringToFrontAndFocus(existing.instanceId);
      return existing.instanceId;
    }

    const instanceId = nextInstanceId();
    const remembered = lastRectByApp.get(appId);
    const rect = remembered
      ? clampToScreen(remembered)
      : cascadedRect(def.defaultSize.width, def.defaultSize.height);
    zCounter += 1;
    const win: ManagedWindow = {
      instanceId,
      appId,
      title: def.title,
      rect,
      restoreRect: null,
      zIndex: zCounter,
      minimized: false,
      maximized: false,
      focused: true,
    };
    set((s) => ({
      windows: [...s.windows.map((w) => ({ ...w, focused: false })), win],
    }));
    persist(win);
    // A genuinely new window, not a refocus of one already open (the
    // `existing` branch above returns before here) — Felix glances toward
    // whatever just appeared instead of sitting idle through it.
    emitCompanionReaction(reactionForAppOpen(appId)).catch(() => {});
    return instanceId;
  },

  close: (instanceId) => {
    const win = get().windows.find((w) => w.instanceId === instanceId);
    set((s) => ({ windows: s.windows.filter((w) => w.instanceId !== instanceId) }));
    if (win) lastRectByApp.set(win.appId, win.rect);
    closeWindowState(instanceId).catch((err) =>
      console.error("Failed to close window state", err)
    );
    emitCompanionReaction("waving").catch(() => {});
  },

  focus: (instanceId) => {
    zCounter += 1;
    const z = zCounter;
    set((s) => ({
      windows: s.windows.map((w) =>
        w.instanceId === instanceId
          ? { ...w, zIndex: z, focused: true, minimized: false }
          : { ...w, focused: false }
      ),
    }));
  },

  bringToFrontAndFocus: (instanceId) => {
    get().focus(instanceId);
  },

  minimize: (instanceId) => {
    set((s) => ({
      windows: s.windows.map((w) =>
        w.instanceId === instanceId ? { ...w, minimized: true, focused: false } : w
      ),
    }));
    const win = get().windows.find((w) => w.instanceId === instanceId);
    if (win) persist(win);
  },

  restore: (instanceId) => {
    get().focus(instanceId);
    const win = get().windows.find((w) => w.instanceId === instanceId);
    if (win) persist(win);
  },

  toggleMaximize: (instanceId) => {
    set((s) => ({
      windows: s.windows.map((w) => {
        if (w.instanceId !== instanceId) return w;
        if (w.maximized) {
          return {
            ...w,
            maximized: false,
            rect: w.restoreRect ?? w.rect,
            restoreRect: null,
          };
        }
        return {
          ...w,
          maximized: true,
          restoreRect: w.rect,
          rect: { x: 8, y: 8, width: window.innerWidth - 16, height: window.innerHeight - 100 },
        };
      }),
    }));
    get().focus(instanceId);
    const win = get().windows.find((w) => w.instanceId === instanceId);
    if (win) persist(win);
  },

  updateRect: (instanceId, rect, opts = { persist: true }) => {
    set((s) => ({
      windows: s.windows.map((w) => (w.instanceId === instanceId ? { ...w, rect } : w)),
    }));
    if (opts.persist) {
      const win = get().windows.find((w) => w.instanceId === instanceId);
      if (win) persist(win);
    }
  },
}));
