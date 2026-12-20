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
import { CozyRoom } from "./room/CozyRoom";
import { RoomErrorBoundary } from "./room/RoomErrorBoundary";
import { useWebGLSupport } from "./room/useWebGLSupport";
import type { DayPhase } from "./room/useDayPhase";

/** QA-only: `?felixRoomPhase=day|sunset|night` forces the room's lighting
 * phase instead of reading the system clock, so the three phases can be
 * screenshotted on demand. Never read outside this one call. */
function roomPhaseOverrideFromUrl(): DayPhase | undefined {
  const value = new URLSearchParams(window.location.search).get("felixRoomPhase");
  return value === "day" || value === "sunset" || value === "night" ? value : undefined;
}

export function Desktop() {
  const desktopEnvironment = useSettingsStore((s) => s.settings.desktopEnvironment);
  const roomGraphicsQuality = useSettingsStore((s) => s.settings.roomGraphicsQuality);
  const companionEnabled = useSettingsStore((s) => s.settings.companionEnabled);
  const webgl = useWebGLSupport();

  // "classic" is an explicit user choice; "room" additionally needs real
  // WebGL support, or we'd be presenting a crashed/blank canvas as the
  // desktop's background instead of falling back honestly.
  const showRoom = desktopEnvironment === "room" && webgl.supported;
  // "auto" is a real (if modest) capability check, not a guess: only a
  // genuine WebGL2 context earns the higher tier (shadows + fairy lights).
  const quality: "high" | "low" =
    roomGraphicsQuality === "high"
      ? "high"
      : roomGraphicsQuality === "low"
        ? "low"
        : webgl.webgl2
          ? "high"
          : "low";

  // Felix lives inside the 3D room when it's shown; the separate, always-
  // on-top OS companion window is only needed as a fallback when there's no
  // room to put him in (classic wallpaper, or WebGL unsupported). Keeping
  // both visible at once would be the exact "disconnected overlay" look the
  // redesign directive called out.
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
          <CozyRoom
            quality={quality}
            phaseOverride={roomPhaseOverrideFromUrl()}
            showFelix={showFelixInRoom}
          />
        </RoomErrorBoundary>
      ) : (
        <Wallpaper />
      )}
      <WidgetLayer />
      <WindowManager />
      <AppLauncher />
      <Dock />
      <DesktopContextMenu />
    </div>
  );
}
