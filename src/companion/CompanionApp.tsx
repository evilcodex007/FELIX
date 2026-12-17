import { useEffect, useRef, useState } from "react";
import { getCurrentWindow, LogicalPosition } from "@tauri-apps/api/window";
import { listen } from "@tauri-apps/api/event";
import type { CompanionAnimationState, DockHoverEvent } from "@/types";
import { EVT_COMPANION_REACT, EVT_DOCK_HOVER } from "@/services/companionBridge";
import { useCompanionStore } from "./companionStore";
import { useIdleBehavior } from "./useIdleBehavior";
import { CompanionPlaceholderArt } from "./CompanionPlaceholderArt";
import { InteractionPanel } from "./InteractionPanel";

const COMPANION_SIZE = 180;
const EASE_STEP = 0.18; // higher = snappier chase toward the dock icon

/** Physical screen position the companion eases toward every animation frame. */
interface Vec2 {
  x: number;
  y: number;
}

export function CompanionApp() {
  const animationState = useCompanionStore((s) => s.animationState);
  const setAnimationState = useCompanionStore((s) => s.setAnimationState);
  const outfit = useCompanionStore((s) => s.outfit);
  const panelOpen = useCompanionStore((s) => s.panelOpen);
  const setPanelOpen = useCompanionStore((s) => s.setPanelOpen);
  const isDragging = useCompanionStore((s) => s.isDragging);
  const setDragging = useCompanionStore((s) => s.setDragging);
  const setMovingToTarget = useCompanionStore((s) => s.setMovingToTarget);

  const { registerActivity } = useIdleBehavior(true);

  const [blinking, setBlinking] = useState(false);

  // "Home" position: where Felix sits when not reacting to a dock hover.
  // Captured the first time we know our own window position, and updated
  // whenever the user drags the companion somewhere new.
  const homePos = useRef<Vec2 | null>(null);
  const targetPos = useRef<Vec2 | null>(null);
  const currentPos = useRef<Vec2 | null>(null);
  const rafId = useRef<number | null>(null);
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

  // ---- capture initial position as "home" ----
  useEffect(() => {
    (async () => {
      const win = getCurrentWindow();
      const pos = await win.outerPosition();
      homePos.current = { x: pos.x, y: pos.y };
      currentPos.current = { x: pos.x, y: pos.y };
    })();
  }, []);

  // ---- smooth movement loop: eases currentPos toward targetPos every frame
  //      and writes it to the real OS window position via setPosition ----
  useEffect(() => {
    const win = getCurrentWindow();

    function tick() {
      if (targetPos.current && currentPos.current && !isDragging) {
        const dx = targetPos.current.x - currentPos.current.x;
        const dy = targetPos.current.y - currentPos.current.y;
        if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
          currentPos.current = {
            x: currentPos.current.x + dx * EASE_STEP,
            y: currentPos.current.y + dy * EASE_STEP,
          };
          win.setPosition(
            new LogicalPosition(currentPos.current.x, currentPos.current.y)
          );
        } else {
          setMovingToTarget(false);
        }
      }
      rafId.current = requestAnimationFrame(tick);
    }
    rafId.current = requestAnimationFrame(tick);
    return () => {
      if (rafId.current) cancelAnimationFrame(rafId.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDragging]);

  // ---- dock hover: main window tells us where an icon is in screen space ----
  useEffect(() => {
    const unlisten = listen<DockHoverEvent>(EVT_DOCK_HOVER, (e) => {
      const { appId, screenX, screenY, expression } = e.payload;
      registerActivity();
      if (appId) {
        // Position Felix just above the hovered icon.
        targetPos.current = {
          x: screenX - COMPANION_SIZE / 2,
          y: screenY - COMPANION_SIZE - 16,
        };
        setMovingToTarget(true);
        setAnimationState(expression ?? "hover-reaction");
        if (reactionTimeout.current) window.clearTimeout(reactionTimeout.current);
      } else {
        // Mouse left the dock — ease back home and return to idle.
        targetPos.current = homePos.current;
        setMovingToTarget(true);
        reactionTimeout.current = window.setTimeout(() => {
          setAnimationState("idle");
        }, 400);
      }
    });
    return () => {
      unlisten.then((u) => u());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- one-shot reactions requested by other modules (e.g. "celebrating"
  //      when a Planner task is completed) ----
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

  // ---- dragging: left-mouse-down on the character starts a native window
  //      drag; releasing updates "home" to the new position ----
  const handleMouseDown = async (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    registerActivity();
    setDragging(true);
    const win = getCurrentWindow();
    try {
      await win.startDragging();
    } finally {
      const pos = await win.outerPosition();
      homePos.current = { x: pos.x, y: pos.y };
      currentPos.current = { x: pos.x, y: pos.y };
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
        <CompanionPlaceholderArt
          state={animationState}
          outfit={outfit}
          size={COMPANION_SIZE}
          blinking={blinking}
        />
      </div>
    </div>
  );
}
