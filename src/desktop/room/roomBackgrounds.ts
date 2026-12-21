import type { RoomId, RoomTimePhase, WeatherCondition } from "@/types";
import forestDay from "@/assets/rooms/forest/day.webp";
import forestNight from "@/assets/rooms/forest/night.webp";
import forestRain from "@/assets/rooms/forest/rain.webp";
import sunsetMusicDay from "@/assets/rooms/sunset-music/day.webp";

/**
 * Real, user-licensed photos bundled under src/assets/rooms/ — the backdrop
 * the redesign directive asked for ("USE THE ACTUAL SUPPLIED REFERENCE
 * IMAGES"), not a code-drawn approximation. Each room may ship more than one
 * genuinely distinct photo (a real night shot, a real rainy shot); where it
 * doesn't, resolveBackground falls back to the closest one it has and a
 * color-grade overlay carries the rest of the atmosphere — it never invents
 * a variant that wasn't actually supplied.
 */
export interface RoomDefinition {
  id: RoomId;
  name: string;
  images: {
    day: string;
    /** Only set where a real night photo was supplied. */
    night?: string;
    /** Only set where a real rainy photo was supplied. */
    rain?: string;
  };
  /** Percent-based position for Felix's feet (see RoomFelix2D's translate). */
  felixPosition: { left: string; top: string };
  hotspots: Partial<Record<keyof typeof import("./roomHotspots").ROOM_HOTSPOTS, { left: string; top: string; width: string; height: string }>>;
}

export const ROOM_REGISTRY: Record<RoomId, RoomDefinition> = {
  forest: {
    id: "forest",
    name: "Forest Sanctuary",
    images: { day: forestDay, night: forestNight, rain: forestRain },
    felixPosition: { left: "88%", top: "92%" },
    hotspots: {
      bookshelf: { left: "72%", top: "18%", width: "22%", height: "55%" },
      daybed: { left: "2%", top: "55%", width: "26%", height: "35%" },
    },
  },
  "sunset-music": {
    id: "sunset-music",
    name: "Sunset Music Room",
    images: { day: sunsetMusicDay },
    felixPosition: { left: "14%", top: "94%" },
    hotspots: {
      desk: { left: "38%", top: "45%", width: "30%", height: "40%" },
    },
  },
};

export const ROOM_ORDER: RoomId[] = ["forest", "sunset-music"];

/** Picks the real supplied photo closest to the requested time/weather, and
 * says how strong a color-grade overlay should run on top of it to carry
 * the rest of the atmosphere the photo itself doesn't show. */
const DAYLIT_PHASES: RoomTimePhase[] = ["early-morning", "late-morning", "afternoon"];

export function resolveBackground(
  room: RoomDefinition,
  phase: RoomTimePhase,
  condition: WeatherCondition
): { image: string; isExactWeather: boolean; isExactPhase: boolean } {
  const isNightPhase = phase === "night" || phase === "dusk";
  const isRaining = condition === "rain" || condition === "storm";
  const isDaylitPhase = DAYLIT_PHASES.includes(phase);

  if (isRaining && room.images.rain) {
    return { image: room.images.rain, isExactWeather: true, isExactPhase: isDaylitPhase };
  }
  if (isNightPhase && room.images.night) {
    return { image: room.images.night, isExactWeather: !isRaining, isExactPhase: true };
  }
  // No matching photo for sunset/dusk specifically (or no night photo at
  // all) — fall back to the day photo and let the color-grade scrim in
  // IllustratedRoom carry the rest of that atmosphere.
  return { image: room.images.day, isExactWeather: !isRaining, isExactPhase: isDaylitPhase };
}
