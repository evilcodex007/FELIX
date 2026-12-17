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
    const widget: WidgetInstance = {
      id: nextWidgetId(),
      widgetType: type,
      x: at?.x ?? 24,
      y: at?.y ?? 24,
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
