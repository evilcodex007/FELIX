import { useEffect, useState } from "react";
import type { CompanionAnimationState, CompanionExpression, CompanionOutfitId } from "@/types";
import { getClip } from "./animations";
import { CompanionPlaceholderArt } from "./CompanionPlaceholderArt";

interface Props {
  state: CompanionAnimationState;
  outfit: CompanionOutfitId;
  expression: CompanionExpression;
  size: number;
  blinking: boolean;
}

/**
 * The single seam between the companion's interaction system (dragging,
 * panel, idle scheduler — all in CompanionApp.tsx) and its character art.
 *
 * Today every clip in animations.ts has `asset: null`, so this always
 * renders the procedural placeholder below. Once a professionally
 * illustrated sprite sheet exists for a pose, set that clip's `asset` to
 * its sheet path (see docs/MASCOT_PIPELINE.md) — this component then
 * animates the real frames instead, and nothing in CompanionApp, the dock,
 * or any module that triggers a reaction has to change.
 */
export function CompanionRenderer({ state, outfit, expression, size, blinking }: Props) {
  const clip = getClip(state);
  const [frame, setFrame] = useState(0);

  useEffect(() => {
    setFrame(0);
    if (!clip.asset || clip.frameCount <= 1) return;
    const interval = window.setInterval(() => {
      setFrame((f) => (f + 1) % clip.frameCount);
    }, 1000 / clip.fps);
    return () => window.clearInterval(interval);
  }, [clip.asset, clip.frameCount, clip.fps, state]);

  if (!clip.asset) {
    return (
      <CompanionPlaceholderArt
        state={state}
        outfit={outfit}
        expression={expression}
        size={size}
        blinking={blinking}
      />
    );
  }

  // Sprite sheets are laid out as a single horizontal strip of equal-width
  // square frames: frameCount frames, each `size` square, left to right.
  return (
    <div
      role="img"
      aria-label={clip.label}
      style={{
        width: size,
        height: size,
        backgroundImage: `url(${clip.asset})`,
        backgroundRepeat: "no-repeat",
        backgroundSize: `${clip.frameCount * 100}% 100%`,
        backgroundPosition: `${(frame / (clip.frameCount - 1 || 1)) * 100}% 0`,
        imageRendering: "auto",
      }}
    />
  );
}
