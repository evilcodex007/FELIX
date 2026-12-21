import { useEffect } from "react";
import { Wallpaper } from "./Wallpaper";
import { AppLauncher } from "./AppLauncher";
import { DesktopContextMenu } from "./DesktopContextMenu";
import { WidgetLayer } from "@/widgets/WidgetLayer";
import { WindowManager } from "@/windows/WindowManager";
import { Dock } from "@/dock/Dock";
import { useSettingsStore } from "@/stores/settingsStore";
import { useWindowStore } from "@/stores/windowStore";
import { setCompanionVisible } from "@/services/system";
import { appLaunchedFromCompanion } from "@/services/companionBridge";
import { IllustratedRoom } from "./room/IllustratedRoom";
import { RoomErrorBoundary } from "./room/RoomErrorBoundary";
import { GlobalMusicAudio } from "./GlobalMusicAudio";

export function Desktop() {
  const desktopEnvironment = useSettingsStore((s) => s.settings.desktopEnvironment);
  const companionEnabled = useSettingsStore((s) => s.settings.companionEnabled);

  // "classic" is an explicit user choice (Settings → Room); the illustrated
  // room is plain SVG/CSS, so unlike the old 3D room it needs no capability
  // check — it renders identically everywhere.
  const showRoom = desktopEnvironment === "room";

  // Felix lives inside the room when it's shown; the separate, always-
  // on-top OS companion window is only needed as a fallback when there's no
  // room to put him in (classic wallpaper). Keeping both visible at once
  // would be the exact "disconnected overlay" look the redesign directive
  // called out.
  const showFelixInRoom = showRoom && companionEnabled;
  useEffect(() => {
    setCompanionVisible(companionEnabled && !showRoom).catch((err) =>
      console.error("Failed to sync companion window visibility", err)
    );
  }, [companionEnabled, showRoom]);

  // The companion's interaction panel ("Talk to Felix", "Show today's
  // tasks", ...) emits felix://open-app; until now nothing in the main
  // window actually listened for it, so every one of those buttons was
  // silently a no-op. Wiring it to the real window store fixes that.
  useEffect(() => {
    const unlistenPromise = appLaunchedFromCompanion((appId) => {
      useWindowStore.getState().open(appId);
    });
    return () => {
      unlistenPromise.then((unlisten) => unlisten());
    };
  }, []);

  return (
    <div className="absolute inset-0 overflow-hidden">
      {showRoom ? (
        <RoomErrorBoundary fallback={<Wallpaper />}>
          <IllustratedRoom showFelix={showFelixInRoom} />
        </RoomErrorBoundary>
      ) : (
        <Wallpaper />
      )}
      <GlobalMusicAudio />
      <WidgetLayer />
      <WindowManager />
      <AppLauncher />
      <Dock />
      <DesktopContextMenu />
    </div>
  );
}
