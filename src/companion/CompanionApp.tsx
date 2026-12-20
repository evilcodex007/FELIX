import { useEffect, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { listen } from "@tauri-apps/api/event";
import type { CompanionAnimationState } from "@/types";
import { EVT_COMPANION_REACT } from "@/services/companionBridge";
import { useCompanionStore } from "./companionStore";
import { useIdleBehavior } from "./useIdleBehavior";
import { CompanionRenderer } from "./CompanionRenderer";
import { InteractionPanel } from "./InteractionPanel";

const COMPANION_SIZE = 180;

export function CompanionApp() {
  const animationState = useCompanionStore((s) => s.animationState);
  const setAnimationState = useCompanionStore((s) => s.setAnimationState);
  const outfit = useCompanionStore((s) => s.outfit);
  const expression = useCompanionStore((s) => s.expression);
  const panelOpen = useCompanionStore((s) => s.panelOpen);
  const setPanelOpen = useCompanionStore((s) => s.setPanelOpen);
  const setDragging = useCompanionStore((s) => s.setDragging);

  const { registerActivity } = useIdleBehavior(true);

  const [blinking, setBlinking] = useState(false);
  const reactionTimeout = useRef<number | null>(null);

  // ---- periodic blink, independent of the main animation state machine ----
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (animationState === "idle" || animationState === "working") {
        setBlinking(true);
        window.setTimeout(() => setBlinking(false), 220);
      }
    }, 4200);
    return () => window.clearInterval(interval);
  }, [animationState]);

  // ---- one-shot reactions requested by other modules (e.g. "celebrating"
  //      when a Planner task is completed). Felix only ever reacts to real
  //      interactions like this — never to hovering a dock icon. ----
  useEffect(() => {
    const unlisten = listen<{ state: CompanionAnimationState }>(
      EVT_COMPANION_REACT,
      (e) => {
        registerActivity();
        setAnimationState(e.payload.state);
        const clipIsOneShot = e.payload.state !== "idle";
        if (clipIsOneShot) {
          if (reactionTimeout.current) window.clearTimeout(reactionTimeout.current);
          reactionTimeout.current = window.setTimeout(() => setAnimationState("idle"), 1600);
        }
      }
    );
    return () => {
      unlisten.then((u) => u());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- dragging: left-mouse-down on the character starts a native window drag ----
  const handleMouseDown = async (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    registerActivity();
    setDragging(true);
    const win = getCurrentWindow();
    try {
      await win.startDragging();
    } finally {
      setDragging(false);
    }
  };

  const handleClick = () => {
    registerActivity();
    setPanelOpen(!panelOpen);
  };

  return (
    <div
      className="relative flex items-end justify-center select-none"
      style={{ width: COMPANION_SIZE, height: COMPANION_SIZE + 40 }}
    >
      <InteractionPanel />
      <div
        onMouseDown={handleMouseDown}
        onClick={handleClick}
        onMouseEnter={() => registerActivity()}
        className="cursor-grab active:cursor-grabbing drop-shadow-[0_12px_18px_rgba(0,0,0,0.45)]"
        title="Click to interact with Felix — drag to move him"
      >
        <CompanionRenderer
          state={animationState}
          outfit={outfit}
          expression={expression}
          size={COMPANION_SIZE}
          blinking={blinking}
        />
      </div>
    </div>
  );
}
