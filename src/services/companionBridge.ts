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

export function appLaunchedFromCompanion(): Promise<UnlistenFn> {
  // Placeholder hook point for Phase 3+: clicking Felix's interaction panel
  // ("Open his AI conversation", "Show today's tasks", ...) will emit a
  // `felix://open-app` event the main window listens for here.
  return listen<{ appId: AppId }>("felix://open-app", () => {});
}
