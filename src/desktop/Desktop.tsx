import { Wallpaper } from "./Wallpaper";
import { AppLauncher } from "./AppLauncher";
import { DesktopContextMenu } from "./DesktopContextMenu";
import { WidgetLayer } from "@/widgets/WidgetLayer";
import { WindowManager } from "@/windows/WindowManager";
import { Dock } from "@/dock/Dock";
import { useSettingsStore } from "@/stores/settingsStore";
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

  return (
    <div className="absolute inset-0 overflow-hidden">
      {showRoom ? (
        <RoomErrorBoundary fallback={<Wallpaper />}>
          <CozyRoom quality={quality} phaseOverride={roomPhaseOverrideFromUrl()} />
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
