import { emit, listen, type UnlistenFn } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { AppId, CompanionAnimationState, DockHoverEvent } from "@/types";

/**
 * Cross-window bridge between the main desktop window and the independent,
 * transparent Felix companion window (see src/companion and
 * src-tauri/src/commands/companion.rs).
 *
 * The two windows never share React state — they are genuinely separate
 * OS-level webviews. Everything passes through Tauri's event system, which
 * works whether or not the companion window currently exists, so the main
 * desktop never has to special-case "companion disabled".
 */

export const EVT_DOCK_HOVER = "felix://dock-hover";
export const EVT_COMPANION_REACT = "felix://companion-react";
export const EVT_COMPANION_SPEAK = "felix://companion-speak";

/** Called by the Dock whenever the pointer enters/leaves an icon. Includes
 * the icon's *screen* (not window-relative) coordinates so the companion
 * window — which lives in independent screen space — can move toward it. */
export async function emitDockHover(event: DockHoverEvent): Promise<void> {
  await emit(EVT_DOCK_HOVER, event);
}

export function onDockHover(cb: (event: DockHoverEvent) => void): Promise<UnlistenFn> {
  return listen<DockHoverEvent>(EVT_DOCK_HOVER, (e) => cb(e.payload));
}

/** Ask the companion to play a one-off reaction (e.g. "celebrating" when a
 * task is completed in the Planner) without changing its idle loop owner. */
export async function emitCompanionReaction(state: CompanionAnimationState): Promise<void> {
  await emit(EVT_COMPANION_REACT, { state });
}

export function onCompanionReaction(
  cb: (state: CompanionAnimationState) => void
): Promise<UnlistenFn> {
  return listen<{ state: CompanionAnimationState }>(EVT_COMPANION_REACT, (e) =>
    cb(e.payload.state)
  );
}

/** Resolves the current window's outer position + size in *screen* pixels.
 * Used by the Dock to translate a hovered icon's client-rect into the
 * global coordinates the companion window needs. */
export async function getMainWindowScreenFrame(): Promise<{
  x: number;
  y: number;
  width: number;
  height: number;
  scaleFactor: number;
}> {
  const win = getCurrentWindow();
  const [physicalPosition, physicalSize, scaleFactor] = await Promise.all([
    win.outerPosition(),
    win.outerSize(),
    win.scaleFactor(),
  ]);
  // Tauri's outerPosition()/outerSize() are physical pixels; the companion
  // window is moved with LogicalPosition, so normalize to logical pixels
  // here once rather than juggling the conversion at every call site.
  const position = physicalPosition.toLogical(scaleFactor);
  const size = physicalSize.toLogical(scaleFactor);
  return {
    x: position.x,
    y: position.y,
    width: size.width,
    height: size.height,
    scaleFactor,
  };
}

export function appLaunchedFromCompanion(): Promise<UnlistenFn> {
  // Placeholder hook point for Phase 3+: clicking Felix's interaction panel
  // ("Open his AI conversation", "Show today's tasks", ...) will emit a
  // `felix://open-app` event the main window listens for here.
  return listen<{ appId: AppId }>("felix://open-app", () => {});
}
