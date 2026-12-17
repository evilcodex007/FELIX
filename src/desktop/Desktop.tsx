import { Wallpaper } from "./Wallpaper";
import { AppLauncher } from "./AppLauncher";
import { DesktopContextMenu } from "./DesktopContextMenu";
import { WidgetLayer } from "@/widgets/WidgetLayer";
import { WindowManager } from "@/windows/WindowManager";
import { Dock } from "@/dock/Dock";

export function Desktop() {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <Wallpaper />
      <WidgetLayer />
      <WindowManager />
      <AppLauncher />
      <Dock />
      <DesktopContextMenu />
    </div>
  );
}
