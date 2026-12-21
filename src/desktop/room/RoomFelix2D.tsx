import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useCompanionStore } from "@/companion/companionStore";
import { useIdleBehavior } from "@/companion/useIdleBehavior";
import { CompanionRenderer } from "@/companion/CompanionRenderer";
import { InteractionPanel } from "@/companion/InteractionPanel";
import { onCompanionReaction } from "@/services/companionBridge";
import type { CompanionAnimationState } from "@/types";

const FELIX_SIZE = 150;

/**
 * Felix, placed inside the illustrated room as an ordinary positioned HTML
 * element (the room itself is now flat SVG/CSS, so this no longer needs
 * react-three-fiber's <Html> bridge the old 3D RoomFelix used). Same
 * character art, same interaction system, same idle/drowsy/asleep scheduler
 * and one-shot reactions via EVT_COMPANION_REACT as before — only the host
 * scene changed.
 */
export function RoomFelix2D({ style }: { style: CSSProperties }) {
  const animationState = useCompanionStore((s) => s.animationState);
  const setAnimationState = useCompanionStore((s) => s.setAnimationState);
  const outfit = useCompanionStore((s) => s.outfit);
  const expression = useCompanionStore((s) => s.expression);
  const panelOpen = useCompanionStore((s) => s.panelOpen);
  const setPanelOpen = useCompanionStore((s) => s.setPanelOpen);

  const { registerActivity } = useIdleBehavior(true);
  const [blinking, setBlinking] = useState(false);
  const reactionTimeout = useRef<number | null>(null);

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (animationState === "idle" || animationState === "working") {
        setBlinking(true);
        window.setTimeout(() => setBlinking(false), 220);
      }
    }, 4200);
    return () => window.clearInterval(interval);
  }, [animationState]);

  useEffect(() => {
    let active = true;
    const unlistenPromise = onCompanionReaction((state: CompanionAnimationState) => {
      if (!active) return;
      registerActivity();
      setAnimationState(state);
      if (state !== "idle") {
        if (reactionTimeout.current) window.clearTimeout(reactionTimeout.current);
        reactionTimeout.current = window.setTimeout(() => setAnimationState("idle"), 1600);
      }
    });
    return () => {
      active = false;
      unlistenPromise.then((unlisten) => unlisten());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className="absolute flex flex-col items-center select-none"
      style={{ ...style, width: FELIX_SIZE, transform: "translate(-50%, -100%)" }}
    >
      <InteractionPanel />
      <div
        onClick={() => {
          registerActivity();
          setPanelOpen(!panelOpen);
        }}
        onMouseEnter={() => registerActivity()}
        className="cursor-pointer drop-shadow-[0_14px_18px_rgba(0,0,0,0.35)]"
        title="Click to interact with Felix"
      >
        <CompanionRenderer
          state={animationState}
          outfit={outfit}
          expression={expression}
          size={FELIX_SIZE}
          blinking={blinking}
        />
      </div>
    </div>
  );
}
