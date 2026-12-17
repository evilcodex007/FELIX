import { Rnd } from "react-rnd";
import { useEffect, useState } from "react";
import { ClockWidget } from "./ClockWidget";

const STORAGE_KEY = "felix.widgets.clock.position";

/**
 * Desktop widget layer (spec section 6). Phase 1 ships one real, draggable
 * widget (Clock) to prove the mechanism end-to-end; the `widgets` /
 * `desktop_layouts` SQLite tables already exist (see src-tauri/migrations)
 * for when more widgets and full per-widget configuration land.
 *
 * Position is persisted to localStorage for now rather than round-tripping
 * through SQLite on every drag frame — swapping that for a DB-backed
 * `desktop_layouts` write is a follow-up, not an architecture change.
 */
export function WidgetLayer() {
  const [pos, setPos] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : { x: 24, y: 24 };
    } catch {
      return { x: 24, y: 24 };
    }
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(pos));
  }, [pos]);

  return (
    <div className="absolute inset-0 pointer-events-none">
      <Rnd
        position={pos}
        size={{ width: 176, height: 96 }}
        enableResizing={false}
        bounds="parent"
        onDragStop={(_, d) => setPos({ x: d.x, y: d.y })}
        className="pointer-events-auto"
        style={{ zIndex: 5 }}
      >
        <ClockWidget />
      </Rnd>
    </div>
  );
}
