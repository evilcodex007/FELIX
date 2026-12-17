import { DOCK_APP_ORDER, APP_REGISTRY } from "@/modules/registry";
import { useWindowStore } from "@/stores/windowStore";
import { DockIcon } from "./DockIcon";

/**
 * The customizable application dock (spec section 6). Phase 1 ships a
 * bottom dock with the core app set; dock position/size are already
 * threaded through AppSettings so Settings can expose "left/right/bottom"
 * and a size slider without further plumbing here.
 */
export function Dock() {
  const windows = useWindowStore((s) => s.windows);
  const open = useWindowStore((s) => s.open);

  return (
    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-[9000]">
      <div
        className="flex items-end gap-2 px-3 py-2.5 rounded-3xl backdrop-blur-xl shadow-dock"
        style={{ background: "var(--felix-dock-bg)", border: "1px solid var(--felix-dock-border)" }}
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
              onLaunch={open}
            />
          );
        })}
      </div>
    </div>
  );
}
