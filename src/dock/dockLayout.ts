export type DockPosition = "bottom" | "left" | "right";

/** Tailwind/inline-style fragments for each dock position — Phase 2 fix
 * for the known Phase 1 gap where `AppSettings.dockPosition` was stored
 * and exposed in Settings but the Dock component ignored it. */
export function dockContainerClass(position: DockPosition): string {
  switch (position) {
    case "left":
      return "absolute left-4 top-1/2 -translate-y-1/2 z-[9000]";
    case "right":
      return "absolute right-4 top-1/2 -translate-y-1/2 z-[9000]";
    case "bottom":
    default:
      return "absolute bottom-4 left-1/2 -translate-x-1/2 z-[9000]";
  }
}

export function dockInnerFlexClass(position: DockPosition): string {
  return position === "left" || position === "right"
    ? "flex flex-col items-end gap-2 px-2.5 py-3 rounded-[26px] backdrop-blur-xl shadow-dock animate-fade-in-up"
    : "flex items-end gap-2 px-3 py-2.5 rounded-[26px] backdrop-blur-xl shadow-dock animate-fade-in-up";
}
