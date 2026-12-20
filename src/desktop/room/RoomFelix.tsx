import { useEffect, useRef, useState } from "react";
import { Html } from "@react-three/drei";
import { useCompanionStore } from "@/companion/companionStore";
import { useIdleBehavior } from "@/companion/useIdleBehavior";
import { CompanionRenderer } from "@/companion/CompanionRenderer";
import { InteractionPanel } from "@/companion/InteractionPanel";
import { onCompanionReaction } from "@/services/companionBridge";
import type { CompanionAnimationState } from "@/types";

const FELIX_SIZE = 108;

/**
 * Felix, rendered as part of the 3D room instead of a separate floating OS
 * window. Same character art, same interaction system (click to open the
 * panel, same idle/drowsy/asleep scheduler, same one-shot reactions via
 * EVT_COMPANION_REACT) as the old companion.html window — only where he
 * lives has changed. See Desktop.tsx for the logic that hides the old
 * companion window while this is shown, and restores it when the room
 * isn't available (no WebGL, or the user picked the classic wallpaper).
 *
 * He is still drawn from the same bust-style placeholder art (no legs) —
 * positioned so its base lines up with the chair seat, which reads as
 * "seated at the desk" without needing a new seated pose we don't have.
 */
export function RoomFelix({ position }: { position: [number, number, number] }) {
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
    <Html position={position} center zIndexRange={[30, 0]} style={{ pointerEvents: "none" }}>
      <div
        className="relative flex flex-col items-center select-none"
        style={{ width: FELIX_SIZE, pointerEvents: "auto" }}
      >
        <InteractionPanel />
        <div
          onClick={() => {
            registerActivity();
            setPanelOpen(!panelOpen);
          }}
          onMouseEnter={() => registerActivity()}
          className="cursor-pointer drop-shadow-[0_10px_16px_rgba(0,0,0,0.4)]"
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
    </Html>
  );
}
