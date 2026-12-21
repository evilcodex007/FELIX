import type { RoomTimePhase, WeatherCondition } from "@/types";

export function phaseForHour(hour: number): RoomTimePhase {
  if (hour >= 5 && hour < 8) return "early-morning";
  if (hour >= 8 && hour < 12) return "late-morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 19) return "sunset";
  if (hour >= 19 && hour < 20.5) return "dusk";
  return "night";
}

export interface RoomPalette {
  phase: RoomTimePhase;
  /** Outside-the-window sky gradient (top → bottom). */
  skyTop: string;
  skyBottom: string;
  /** Warm light spilling through the window onto the room's interior. */
  windowLight: string;
  windowLightOpacity: number;
  /** Overall interior wash, laid over the furniture as a soft color tint. */
  interiorTint: string;
  interiorTintOpacity: number;
  /** Lamps/fairy-lights glow — barely visible by day, the dominant light at night. */
  lampGlowOpacity: number;
  /** Wall and floor base colors. */
  wall: string;
  wallShadow: string;
  floor: string;
  /** Whether celestial body drawn is the sun or the moon. */
  celestial: "sun" | "moon" | "none";
  starsOpacity: number;
  vignette: number;
}

const BASE_PALETTES: Record<RoomTimePhase, RoomPalette> = {
  "early-morning": {
    phase: "early-morning",
    skyTop: "#9fb8d9",
    skyBottom: "#f6d8bd",
    windowLight: "#ffe9c7",
    windowLightOpacity: 0.35,
    interiorTint: "#f3e6d6",
    interiorTintOpacity: 0.18,
    lampGlowOpacity: 0.12,
    wall: "#efe1cf",
    wallShadow: "#ddc9ad",
    floor: "#c9a06a",
    celestial: "sun",
    starsOpacity: 0,
    vignette: 0.18,
  },
  "late-morning": {
    phase: "late-morning",
    skyTop: "#8fc5ec",
    skyBottom: "#d9ecf5",
    windowLight: "#fff6e0",
    windowLightOpacity: 0.3,
    interiorTint: "#fbf3e4",
    interiorTintOpacity: 0.1,
    lampGlowOpacity: 0.05,
    wall: "#f3e8d8",
    wallShadow: "#e2d2b8",
    floor: "#cda872",
    celestial: "sun",
    starsOpacity: 0,
    vignette: 0.14,
  },
  afternoon: {
    phase: "afternoon",
    skyTop: "#6fb3e8",
    skyBottom: "#bfe1ef",
    windowLight: "#fff3da",
    windowLightOpacity: 0.32,
    interiorTint: "#f7ecd9",
    interiorTintOpacity: 0.12,
    lampGlowOpacity: 0.06,
    wall: "#f0e3d0",
    wallShadow: "#ddc8a8",
    floor: "#c69c64",
    celestial: "sun",
    starsOpacity: 0,
    vignette: 0.16,
  },
  sunset: {
    phase: "sunset",
    skyTop: "#7a5fa0",
    skyBottom: "#f5955a",
    windowLight: "#ffb06a",
    windowLightOpacity: 0.48,
    interiorTint: "#f3c58e",
    interiorTintOpacity: 0.22,
    lampGlowOpacity: 0.25,
    wall: "#ecd2b4",
    wallShadow: "#c99f78",
    floor: "#b9804c",
    celestial: "sun",
    starsOpacity: 0,
    vignette: 0.24,
  },
  dusk: {
    phase: "dusk",
    skyTop: "#352a5e",
    skyBottom: "#a85f84",
    windowLight: "#d98b7a",
    windowLightOpacity: 0.4,
    interiorTint: "#5c4a6e",
    interiorTintOpacity: 0.28,
    lampGlowOpacity: 0.45,
    wall: "#d9c0b8",
    wallShadow: "#9c7f87",
    floor: "#8c5f49",
    celestial: "moon",
    starsOpacity: 0.3,
    vignette: 0.32,
  },
  night: {
    phase: "night",
    skyTop: "#0c0e24",
    skyBottom: "#232a52",
    windowLight: "#7a8fd4",
    windowLightOpacity: 0.22,
    interiorTint: "#232241",
    interiorTintOpacity: 0.42,
    lampGlowOpacity: 0.65,
    wall: "#2e2a3e",
    wallShadow: "#1c1a28",
    floor: "#2a2030",
    celestial: "moon",
    starsOpacity: 0.85,
    vignette: 0.45,
  },
};

/** Weather never replaces the time palette — it mutes/darkens it, matching
 * Part 4.6's "sunny at 11:30am" / "rainy at 11:30am" examples, which both
 * read as the same time of day with a different atmosphere layered on top. */
export function applyWeather(base: RoomPalette, weather: WeatherCondition): RoomPalette {
  switch (weather) {
    case "cloudy":
      return {
        ...base,
        skyTop: mute(base.skyTop),
        skyBottom: mute(base.skyBottom),
        windowLightOpacity: base.windowLightOpacity * 0.65,
        starsOpacity: base.starsOpacity * 0.4,
      };
    case "rain":
      return {
        ...base,
        skyTop: mute(mute(base.skyTop)),
        skyBottom: mute(mute(base.skyBottom)),
        windowLightOpacity: base.windowLightOpacity * 0.45,
        lampGlowOpacity: Math.min(1, base.lampGlowOpacity + 0.25),
        interiorTintOpacity: base.interiorTintOpacity + 0.08,
        starsOpacity: 0,
      };
    case "storm":
      return {
        ...base,
        skyTop: "#1c2130",
        skyBottom: "#3a4150",
        windowLightOpacity: base.windowLightOpacity * 0.3,
        lampGlowOpacity: Math.min(1, base.lampGlowOpacity + 0.35),
        interiorTintOpacity: base.interiorTintOpacity + 0.14,
        starsOpacity: 0,
        vignette: base.vignette + 0.1,
      };
    case "snow":
      return {
        ...base,
        skyTop: mute(base.skyTop, 0.5),
        skyBottom: "#e7edf5",
        windowLightOpacity: base.windowLightOpacity * 0.8,
        lampGlowOpacity: Math.min(1, base.lampGlowOpacity + 0.15),
      };
    case "clear":
    case "unknown":
    default:
      return base;
  }
}

function mute(hex: string, amount = 0.35): string {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const toward = 150;
  const mix = (c: number) => Math.round(c + (toward - c) * amount);
  return `#${[mix(r), mix(g), mix(b)].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

export function paletteFor(phase: RoomTimePhase, weather: WeatherCondition): RoomPalette {
  return applyWeather(BASE_PALETTES[phase], weather);
}
