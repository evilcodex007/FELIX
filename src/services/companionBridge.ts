import { emit, listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { AppId, CompanionAnimationState } from "@/types";

/**
 * Cross-window bridge between the main desktop window and the independent,
 * transparent Felix companion window (see src/companion and
 * src-tauri/src/commands/companion.rs).
 *
 * The two windows never share React state — they are genuinely separate
 * OS-level webviews. Everything passes through Tauri's event system, which
 * works whether or not the companion window currently exists, so the main
 * desktop never has to special-case "companion disabled".
 *
 * Felix lives in the room, not on the dock: there is deliberately no
 * dock-hover event here. He reacts only to real interactions (completing a
 * task, finishing a chapter, etc. via emitCompanionReaction below).
 */

export const EVT_COMPANION_REACT = "felix://companion-react";
export const EVT_COMPANION_SPEAK = "felix://companion-speak";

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

/** Clicking an action in Felix's interaction panel ("Talk to Felix", "Show
 * today's tasks", ...) emits `felix://open-app`; the main window passes the
 * app id straight to its window store so the app actually opens. */
export function appLaunchedFromCompanion(cb: (appId: AppId) => void): Promise<UnlistenFn> {
  return listen<{ appId: AppId }>("felix://open-app", (e) => cb(e.payload.appId));
}
