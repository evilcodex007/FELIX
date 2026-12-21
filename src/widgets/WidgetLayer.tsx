import { Rnd } from "react-rnd";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { useWidgetStore } from "./widgetStore";
import { WIDGET_REGISTRY } from "./widgetRegistry";
import { useSettingsStore } from "@/stores/settingsStore";

const LEGACY_CLOCK_POSITION_KEY = "felix.widgets.clock.position";

/**
 * Desktop widget layer (Phase 2). Widgets are now real SQLite rows
 * (the `widgets` table already existed since Phase 1) instead of a single
 * hardcoded Clock persisted to localStorage — any number of widgets from
 * the gallery (see DesktopContextMenu's "Add widget" submenu) can be
 * placed, dragged, resized and removed, each round-tripping through
 * src-tauri/src/commands/widgets.rs.
 */
export function WidgetLayer() {
  // Hydrated once in App.tsx alongside settings/windows, before Desktop
  // (and therefore this component) ever mounts.
  const widgets = useWidgetStore((s) => s.widgets);
  const hydrated = useWidgetStore((s) => s.hydrated);
  const addWidget = useWidgetStore((s) => s.addWidget);
  const removeWidget = useWidgetStore((s) => s.removeWidget);
  const updateRect = useWidgetStore((s) => s.updateRect);
  // In the 3D room, a flat dashboard card just floating over the rendered
  // scene reads as a sticker pasted on top of a photo. Pinning it to the
  // room's own corkboard-and-washi-tape visual language (there's a literal
  // pinboard on the wall) makes it read as something that belongs in the
  // room instead. Classic wallpaper mode keeps the plain card look it
  // always had — that flat background never had this problem.
  const pinnedStyle = useSettingsStore((s) => s.settings.desktopEnvironment === "room");

  // One-time correction for installs that already seeded a Clock widget at
  // the old default position (24,24), which the launcher button (fixed at
  // top-5/left-5, 44px) overlapped. Only nudges a widget still sitting
  // exactly there — never touches one the user has since moved.
  useEffect(() => {
    if (!hydrated) return;
    const clock = widgets.find((w) => w.widgetType === "clock" && w.x === 24 && w.y === 24);
    if (clock) updateRect(clock.id, { x: 24, y: 88, width: clock.width, height: clock.height });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  // One-time migration: Phase 1 stored a single Clock widget's position in
  // localStorage. If this is the very first Phase-2 launch (no widgets in
  // SQLite yet) and that old key exists, carry the Clock over instead of
  // silently losing it.
  //
  // `seeded` guards this independently of React re-rendering: in dev,
  // StrictMode fires this effect twice against the same `widgets: []`
  // closure before the first `addWidget` call's state update has caused a
  // re-render, so the `widgets.length > 0` check alone isn't enough to stop
  // a second Clock from being seeded on top of the first — this ref makes
  // the seed a true one-shot regardless of render timing.
  const seeded = useRef(false);
  useEffect(() => {
    if (!hydrated || widgets.length > 0 || seeded.current) return;
    seeded.current = true;
    try {
      const raw = localStorage.getItem(LEGACY_CLOCK_POSITION_KEY);
      if (raw) {
        const pos = JSON.parse(raw) as { x: number; y: number };
        addWidget("clock", pos);
        localStorage.removeItem(LEGACY_CLOCK_POSITION_KEY);
        return;
      }
    } catch {
      // ignore malformed legacy data
    }
    // Fresh install with nothing persisted anywhere: seed the desktop with
    // the same default Clock widget Phase 1 always showed. y:88 (not 24)
    // so it clears the launcher button fixed at top-5/left-5 (44px) instead
    // of overlapping its first line of text.
    addWidget("clock", { x: 24, y: 88 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  if (!hydrated) return null;

  return (
    <div className="absolute inset-0 pointer-events-none">
      {widgets.map((widget) => {
        const def = WIDGET_REGISTRY[widget.widgetType];
        if (!def) return null;
        const Component = def.component;
        return (
          <Rnd
            key={widget.id}
            position={{ x: widget.x, y: widget.y }}
            size={{ width: widget.width, height: widget.height }}
            enableResizing={false}
            bounds="parent"
            onDragStop={(_, d) =>
              updateRect(widget.id, { x: d.x, y: d.y, width: widget.width, height: widget.height })
            }
            className="pointer-events-auto group"
            style={{ zIndex: 5 }}
            data-felix-surface
          >
            <div
              className="relative felix-card-hover rounded-[var(--felix-radius-lg)] animate-pop-in"
              style={{
                filter: pinnedStyle
                  ? "drop-shadow(0 16px 28px rgba(0,0,0,0.45)) drop-shadow(0 2px 4px rgba(0,0,0,0.3))"
                  : "drop-shadow(0 10px 24px rgba(0,0,0,0.35))",
              }}
            >
              {pinnedStyle && (
                <div
                  aria-hidden
                  className="absolute left-1/2 -top-2.5 w-9 h-5 -translate-x-1/2 -rotate-2 rounded-[2px]"
                  style={{
                    background: "var(--felix-accent)",
                    opacity: 0.55,
                    boxShadow: "0 2px 4px rgba(0,0,0,0.25)",
                  }}
                />
              )}
              <Component />
              <button
                onClick={() => removeWidget(widget.id)}
                className="absolute -top-2 -right-2 w-5 h-5 rounded-full items-center justify-center hidden group-hover:flex"
                style={{
                  background: "var(--felix-surface)",
                  border: "1px solid var(--felix-border)",
                  boxShadow: "var(--felix-shadow-soft)",
                }}
                aria-label={`Remove ${def.title} widget`}
              >
                <X size={11} color="var(--felix-text-secondary)" />
              </button>
            </div>
          </Rnd>
        );
      })}
    </div>
  );
}
