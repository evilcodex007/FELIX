import { invoke } from "@tauri-apps/api/core";

/**
 * Windows startup + tray integration (spec section 22). Wraps
 * @tauri-apps/plugin-autostart so the Settings UI has one place to call
 * regardless of which underlying plugin/command implements it.
 */
export async function setLaunchAtStartup(enabled: boolean): Promise<void> {
  const { enable, disable } = await import("@tauri-apps/plugin-autostart");
  if (enabled) {
    await enable();
  } else {
    await disable();
  }
}

export async function isLaunchAtStartupEnabled(): Promise<boolean> {
  const { isEnabled } = await import("@tauri-apps/plugin-autostart");
  return isEnabled();
}

export async function setCloseToTray(enabled: boolean): Promise<void> {
  await invoke("set_close_to_tray", { enabled });
}

export async function minimizeToTray(): Promise<void> {
  await invoke("minimize_to_tray");
}

/** Phase 2: actually shows/hides the companion's real OS window — Phase 1
 * only persisted `companionEnabled` to SQLite without touching the window. */
export async function setCompanionVisible(visible: boolean): Promise<void> {
  await invoke("set_companion_visible", { visible });
}

export async function getCompanionVisible(): Promise<boolean> {
  return invoke<boolean>("get_companion_visible");
}
