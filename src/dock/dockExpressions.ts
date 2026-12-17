import type { AppId, CompanionAnimationState } from "@/types";

/**
 * Per-app companion reaction when its dock icon is hovered (Phase 2,
 * spec section 4 "Hover behavior" examples: Books -> curious, Music ->
 * happy, Games -> excited, Planner -> attentive, Settings -> thoughtful).
 * `thinking` and `working` stand in for "curious"/"attentive" since
 * those aren't separate states in the 15-state animation framework
 * (src/companion/animations.ts) — reusing existing states rather than
 * inventing new ones outside that framework.
 */
export const DOCK_HOVER_EXPRESSION: Partial<Record<AppId, CompanionAnimationState>> = {
  home: "waving",
  "felix-ai": "excited",
  books: "thinking",
  music: "happy",
  planner: "working",
  arcade: "excited",
  study: "thinking",
  creative: "happy",
  instruments: "happy",
  "stray-kids": "celebrating",
  settings: "thinking",
};

export function expressionForApp(appId: AppId): CompanionAnimationState {
  return DOCK_HOVER_EXPRESSION[appId] ?? "hover-reaction";
}
