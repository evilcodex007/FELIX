import { create } from "zustand";
import type { WidgetInstance, WidgetType } from "./widgetTypes";
import { WIDGET_REGISTRY } from "./widgetRegistry";
import {
  deleteWidget as deleteWidgetRow,
  loadWidgets,
  saveWidget as saveWidgetRow,
  type WidgetRecord,
} from "@/services/db";

function nextWidgetId(): string {
  return `widget_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function rectsOverlap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number }
): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/**
 * Two widgets added at (or near) the same spot — e.g. right-clicking the
 * same corner of the desktop twice across separate sessions — used to land
 * exactly on top of each other with no way to tell them apart until you
 * dragged one off. Cascades the new widget's position, Windows/macOS-style,
 * until it clears every existing widget's rect, instead of ever planting
 * one widget directly on top of another.
 */
const CASCADE_STEP = 32;
const CASCADE_MAX_ATTEMPTS = 24;
const CASCADE_COLUMNS = 6;

function findFreePosition(
  requested: { x: number; y: number },
  size: { width: number; height: number },
  existing: WidgetInstance[]
): { x: number; y: number } {
  for (let attempt = 0; attempt < CASCADE_MAX_ATTEMPTS; attempt++) {
    const candidate = {
      x: requested.x + CASCADE_STEP * (attempt % CASCADE_COLUMNS),
      y: requested.y + CASCADE_STEP * Math.floor(attempt / CASCADE_COLUMNS),
    };
    const candidateRect = { ...candidate, ...size };
    const collides = existing.some((w) => rectsOverlap(candidateRect, w));
    if (!collides) return candidate;
  }
  // Every cascade slot collided (an unusual number of widgets already
  // stacked nearby) — fall back to the last offset tried rather than loop
  // forever; it's still clearly offset from the originally requested spot.
  return {
    x: requested.x + CASCADE_STEP * ((CASCADE_MAX_ATTEMPTS - 1) % CASCADE_COLUMNS),
    y: requested.y + CASCADE_STEP * Math.floor((CASCADE_MAX_ATTEMPTS - 1) / CASCADE_COLUMNS),
  };
}

function toRecord(w: WidgetInstance): WidgetRecord {
  return {
    id: w.id,
    widgetType: w.widgetType,
    x: Math.round(w.x),
    y: Math.round(w.y),
    width: Math.round(w.width),
    height: Math.round(w.height),
    config: Object.keys(w.config).length ? JSON.stringify(w.config) : null,
    visible: true,
  };
}

function fromRecord(r: WidgetRecord): WidgetInstance {
  let config: Record<string, unknown> = {};
  if (r.config) {
    try {
      config = JSON.parse(r.config);
    } catch {
      config = {};
    }
  }
  return {
    id: r.id,
    widgetType: r.widgetType as WidgetType,
    x: r.x,
    y: r.y,
    width: r.width,
    height: r.height,
    config,
  };
}

interface WidgetState {
  widgets: WidgetInstance[];
  hydrated: boolean;
  hydrate: () => Promise<void>;
  addWidget: (type: WidgetType, at?: { x: number; y: number }) => void;
  removeWidget: (id: string) => void;
  updateRect: (id: string, rect: { x: number; y: number; width: number; height: number }) => void;
}

export const useWidgetStore = create<WidgetState>((set, get) => ({
  widgets: [],
  hydrated: false,

  hydrate: async () => {
    try {
      const rows = await loadWidgets();
      set({ widgets: rows.map(fromRecord), hydrated: true });
    } catch (err) {
      console.error("Failed to load widgets, starting with none", err);
      set({ widgets: [], hydrated: true });
    }
  },

  addWidget: (type, at) => {
    const def = WIDGET_REGISTRY[type];
    const requested = { x: at?.x ?? 24, y: at?.y ?? 24 };
    const position = findFreePosition(requested, def.defaultSize, get().widgets);
    const widget: WidgetInstance = {
      id: nextWidgetId(),
      widgetType: type,
      x: position.x,
      y: position.y,
      width: def.defaultSize.width,
      height: def.defaultSize.height,
      config: {},
    };
    set((s) => ({ widgets: [...s.widgets, widget] }));
    saveWidgetRow(toRecord(widget)).catch((err) =>
      console.error("Failed to persist new widget", err)
    );
  },

  removeWidget: (id) => {
    set((s) => ({ widgets: s.widgets.filter((w) => w.id !== id) }));
    deleteWidgetRow(id).catch((err) => console.error("Failed to delete widget", err));
  },

  updateRect: (id, rect) => {
    set((s) => ({
      widgets: s.widgets.map((w) => (w.id === id ? { ...w, ...rect } : w)),
    }));
    const widget = get().widgets.find((w) => w.id === id);
    if (widget) {
      saveWidgetRow(toRecord(widget)).catch((err) =>
        console.error("Failed to persist widget rect", err)
      );
    }
  },
}));
