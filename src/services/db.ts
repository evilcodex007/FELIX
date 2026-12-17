import { invoke } from "@tauri-apps/api/core";
import type { AppSettings, ManagedWindow, ThemeId } from "@/types";

/**
 * Thin, typed wrapper around the Tauri commands exposed by src-tauri.
 * Nothing in the React layer should call `invoke` directly outside this
 * file — that keeps the IPC contract in one place as new modules
 * (Books, Music, Planner, ...) add their own commands later.
 */

export async function loadSettings(): Promise<AppSettings> {
  return invoke<AppSettings>("get_settings");
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  return invoke("save_settings", { settings });
}

export async function setActiveTheme(themeId: ThemeId): Promise<void> {
  return invoke("set_active_theme", { themeId });
}

export interface PersistedWindowState {
  instanceId: string;
  appId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  minimized: boolean;
  maximized: boolean;
}

export async function loadWindowStates(): Promise<PersistedWindowState[]> {
  return invoke<PersistedWindowState[]>("get_window_states");
}

export async function saveWindowState(win: ManagedWindow): Promise<void> {
  return invoke("save_window_state", {
    windowState: {
      instanceId: win.instanceId,
      appId: win.appId,
      x: Math.round(win.rect.x),
      y: Math.round(win.rect.y),
      width: Math.round(win.rect.width),
      height: Math.round(win.rect.height),
      minimized: win.minimized,
      maximized: win.maximized,
    },
  });
}

export async function deleteWindowState(instanceId: string): Promise<void> {
  return invoke("delete_window_state", { instanceId });
}

export async function getAppVersion(): Promise<string> {
  return invoke<string>("get_app_version");
}

export async function getDbInfo(): Promise<{ path: string; schemaVersion: number }> {
  return invoke("get_db_info");
}
