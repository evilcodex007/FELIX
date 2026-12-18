import { DOCK_APP_ORDER, APP_REGISTRY } from "@/modules/registry";
import { useWindowStore } from "@/stores/windowStore";
import { useSettingsStore } from "@/stores/settingsStore";
import { DockIcon } from "./DockIcon";
import { dockContainerClass, dockInnerFlexClass } from "./dockLayout";

/**
 * The customizable application dock (spec section 6). Phase 2: actually
 * honors `AppSettings.dockPosition` / `dockSize` (Phase 1 stored these but
 * the component was hardcoded to a bottom, fixed-size dock).
 */
export function Dock() {
  const windows = useWindowStore((s) => s.windows);
  const open = useWindowStore((s) => s.open);
  const dockPosition = useSettingsStore((s) => s.settings.dockPosition);
  const dockSize = useSettingsStore((s) => s.settings.dockSize);

  return (
    <div className={dockContainerClass(dockPosition)} data-felix-surface>
      <div
        className={dockInnerFlexClass(dockPosition)}
        style={{
          background: "var(--felix-dock-bg)",
          border: "1px solid var(--felix-dock-border)",
          boxShadow: "var(--felix-shadow-elevated), inset 0 1px 0 rgba(255,255,255,0.08)",
        }}
      >
        {DOCK_APP_ORDER.map((appId) => {
          const app = APP_REGISTRY[appId];
          const win = windows.find((w) => w.appId === appId);
          return (
            <DockIcon
              key={appId}
              app={app}
              isOpen={!!win}
              isFocused={!!win?.focused && !win.minimized}
              position={dockPosition}
              iconSize={dockSize}
              onLaunch={open}
            />
          );
        })}
      </div>
    </div>
  );
}
