import { useEffect, useState } from "react";

export type DayPhase = "day" | "sunset" | "night";

export interface DayPhaseLighting {
  phase: DayPhase;
  /** Hemisphere light sky/ground colors. */
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  ambientColor: string;
  ambientIntensity: number;
  /** The directional "sun"/"moon" light pouring through the round window. */
  keyColor: string;
  keyIntensity: number;
  /** Secondary warm point light near the window. */
  windowGlowColor: string;
  windowGlowIntensity: number;
  /** The round window's own glass tint/glow — what's visible "through" it. */
  windowGlassColor: string;
  windowGlassIntensity: number;
  /** Tone-mapping exposure and bloom strength, tuned per phase. */
  exposure: number;
  bloomIntensity: number;
  /** Background behind the canvas, seen past the walls' far edges. */
  background: string;
}

const PHASES: Record<DayPhase, DayPhaseLighting> = {
  day: {
    phase: "day",
    hemiSky: "#fff6ea",
    hemiGround: "#8a7a68",
    hemiIntensity: 0.6,
    ambientColor: "#fff8ee",
    ambientIntensity: 0.4,
    keyColor: "#fff2d2",
    keyIntensity: 1.1,
    windowGlowColor: "#ffedbd",
    windowGlowIntensity: 0.7,
    windowGlassColor: "#fff6e0",
    windowGlassIntensity: 0.35,
    exposure: 1.15,
    bloomIntensity: 0.3,
    background: "#f6ebdd",
  },
  sunset: {
    phase: "sunset",
    hemiSky: "#ffe3b8",
    hemiGround: "#7a6652",
    hemiIntensity: 0.5,
    ambientColor: "#fff1dc",
    ambientIntensity: 0.3,
    keyColor: "#ffb870",
    keyIntensity: 1.3,
    windowGlowColor: "#ffb870",
    windowGlowIntensity: 0.9,
    windowGlassColor: "#ffb870",
    windowGlassIntensity: 0.45,
    exposure: 1.1,
    bloomIntensity: 0.45,
    background: "#f3e6d8",
  },
  night: {
    phase: "night",
    hemiSky: "#3a3f66",
    hemiGround: "#1c1a24",
    hemiIntensity: 0.3,
    ambientColor: "#2c2e4a",
    ambientIntensity: 0.22,
    keyColor: "#8fa3d9",
    keyIntensity: 0.4,
    windowGlowColor: "#f0d98c",
    windowGlowIntensity: 0.55,
    windowGlassColor: "#4a5a8f",
    windowGlassIntensity: 0.1,
    exposure: 0.85,
    bloomIntensity: 0.65,
    background: "#15162a",
  },
};

function phaseForHour(hour: number): DayPhase {
  if (hour >= 7 && hour < 17) return "day";
  if (hour >= 17 && hour < 20) return "sunset";
  return "night";
}

/**
 * Drives the room's lighting from the real system clock, re-checked once a
 * minute — a genuine day/night cycle rather than a single fixed "sunset
 * forever" look. `phaseOverride` exists only for visual QA (forcing a
 * specific phase to screenshot it on demand) and is never set in normal use.
 */
export function useDayPhase(phaseOverride?: DayPhase): DayPhaseLighting {
  const [hour, setHour] = useState(() => new Date().getHours());

  useEffect(() => {
    if (phaseOverride) return;
    const id = window.setInterval(() => setHour(new Date().getHours()), 60_000);
    return () => window.clearInterval(id);
  }, [phaseOverride]);

  return PHASES[phaseOverride ?? phaseForHour(hour)];
}
