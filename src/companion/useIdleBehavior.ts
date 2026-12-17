import { useEffect, useRef } from "react";
import { useCompanionStore } from "./companionStore";

/**
 * Idle behavior scheduler (spec section 7, "Idle behavior"):
 *   - after `drowsyAfterMs` of no interaction, Felix becomes drowsy
 *   - after `asleepAfterMs`, he falls asleep
 *   - any interaction (drag start, panel open, dock hover) wakes him
 * Disableable via settings (`companionIdleBehavior`), per the spec's
 * "Include controls to disable idle behavior."
 */
export function useIdleBehavior(enabled: boolean) {
  const setDrowsy = useCompanionStore((s) => s.setDrowsy);
  const setAsleep = useCompanionStore((s) => s.setAsleep);
  const setAnimationState = useCompanionStore((s) => s.setAnimationState);
  const wake = useCompanionStore((s) => s.wake);

  const drowsyTimer = useRef<number | null>(null);
  const asleepTimer = useRef<number | null>(null);

  const drowsyAfterMs = 90_000; // 1.5 min of no interaction
  const asleepAfterMs = 240_000; // 4 min of no interaction

  const resetTimers = () => {
    if (drowsyTimer.current) window.clearTimeout(drowsyTimer.current);
    if (asleepTimer.current) window.clearTimeout(asleepTimer.current);
    if (!enabled) return;

    drowsyTimer.current = window.setTimeout(() => {
      setDrowsy(true);
      setAnimationState("sleepy");
    }, drowsyAfterMs);

    asleepTimer.current = window.setTimeout(() => {
      setAsleep(true);
      setAnimationState("sleeping");
    }, asleepAfterMs);
  };

  const registerActivity = () => {
    const { isDrowsy, isAsleep } = useCompanionStore.getState();
    if (isDrowsy || isAsleep) {
      wake();
      window.setTimeout(() => setAnimationState("idle"), 700);
    }
    resetTimers();
  };

  useEffect(() => {
    resetTimers();
    return () => {
      if (drowsyTimer.current) window.clearTimeout(drowsyTimer.current);
      if (asleepTimer.current) window.clearTimeout(asleepTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  return { registerActivity };
}
