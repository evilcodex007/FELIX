import type { CompanionAnimationState } from "@/types";

/**
 * Animation-state metadata for the anime Felix companion.
 *
 * This is the modular animation framework called for in Phase 3: a single
 * table the renderer (FelixCharacter.tsx), the idle-behavior scheduler and
 * the dock-hover reaction system all read from. Swapping a placeholder for
 * final character art (a sprite sheet or a set of PNG/WebP frames produced
 * from the Phase-0 character sheet) means changing `asset` and `frames`
 * here — nothing else in the companion needs to change.
 *
 * PLACEHOLDER ASSETS: `asset: null` means FelixCharacter falls back to a
 * procedurally drawn SVG placeholder (see CompanionPlaceholderArt.tsx),
 * clearly watermarked "PLACEHOLDER" in dev builds. No file here claims to
 * be finished artwork.
 */
export interface AnimationClip {
  state: CompanionAnimationState;
  label: string;
  /** Path to a sprite sheet / WebP sequence, once real art exists. */
  asset: string | null;
  frameCount: number;
  fps: number;
  loop: boolean;
  /** How long a one-shot reaction plays before falling back to idle, ms. */
  durationMs: number | null;
}

export const ANIMATION_CLIPS: Record<CompanionAnimationState, AnimationClip> = {
  idle: { state: "idle", label: "Idle", asset: null, frameCount: 4, fps: 6, loop: true, durationMs: null },
  blink: { state: "blink", label: "Blinking", asset: null, frameCount: 2, fps: 12, loop: false, durationMs: 220 },
  happy: { state: "happy", label: "Happy", asset: null, frameCount: 4, fps: 8, loop: false, durationMs: 1400 },
  excited: { state: "excited", label: "Excited", asset: null, frameCount: 6, fps: 10, loop: false, durationMs: 1600 },
  sleepy: { state: "sleepy", label: "Sleepy", asset: null, frameCount: 3, fps: 4, loop: true, durationMs: null },
  sleeping: { state: "sleeping", label: "Sleeping", asset: null, frameCount: 2, fps: 2, loop: true, durationMs: null },
  thinking: { state: "thinking", label: "Thinking", asset: null, frameCount: 4, fps: 6, loop: true, durationMs: null },
  talking: { state: "talking", label: "Talking", asset: null, frameCount: 4, fps: 8, loop: true, durationMs: null },
  surprised: { state: "surprised", label: "Surprised", asset: null, frameCount: 2, fps: 10, loop: false, durationMs: 700 },
  waving: { state: "waving", label: "Waving", asset: null, frameCount: 4, fps: 8, loop: false, durationMs: 1200 },
  working: { state: "working", label: "Working", asset: null, frameCount: 4, fps: 6, loop: true, durationMs: null },
  sad: { state: "sad", label: "Sad", asset: null, frameCount: 3, fps: 4, loop: false, durationMs: 1600 },
  celebrating: { state: "celebrating", label: "Celebrating", asset: null, frameCount: 6, fps: 12, loop: false, durationMs: 1800 },
  "hover-reaction": { state: "hover-reaction", label: "Dock Hover Reaction", asset: null, frameCount: 4, fps: 10, loop: false, durationMs: 900 },
  walking: { state: "walking", label: "Walking/Floating Transition", asset: null, frameCount: 4, fps: 8, loop: true, durationMs: null },
  reading: { state: "reading", label: "Reading", asset: null, frameCount: 3, fps: 4, loop: true, durationMs: null },
  studying: { state: "studying", label: "Studying", asset: null, frameCount: 3, fps: 4, loop: true, durationMs: null },
  dancing: { state: "dancing", label: "Dancing", asset: null, frameCount: 6, fps: 10, loop: true, durationMs: null },
  "listening-music": { state: "listening-music", label: "Listening to Music", asset: null, frameCount: 4, fps: 6, loop: true, durationMs: null },
};

export function getClip(state: CompanionAnimationState): AnimationClip {
  return ANIMATION_CLIPS[state];
}
