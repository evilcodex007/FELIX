import type { RoomId, RoomTimePhase, ThemePalette, WeatherCondition } from "@/types";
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
/** The window-chrome palette that matches this room's own photo (warm wood
 * tones for Forest Sanctuary, warm sunset amber for Sunset Music Room) — see
 * applyRoomPaletteToDocument. Deliberately a subset of ThemePalette plus the
 * dock/widget surface colors: rooms don't carry a font or ambient-effect
 * choice, those still come from the seasonal ThemeId. */
export interface RoomPalette {
  palette: ThemePalette;
  dockStyle: { background: string; border: string; iconGlow: string };
  widgetStyle: { background: string; border: string };
}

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
  roomPalette: RoomPalette;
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
    roomPalette: {
      palette: {
        background: "#2b2118",
        backgroundGradient: "linear-gradient(180deg, #3a2e20 0%, #1c150e 100%)",
        surface: "#3a2c1e",
        surfaceAlt: "#2e2318",
        border: "#55402a",
        primary: "#c9893f",
        primaryHover: "#dba157",
        secondary: "#7a9b6e",
        accent: "#e0a85c",
        textPrimary: "#f3e7d3",
        textSecondary: "#d9c6a8",
        textMuted: "#a98f6e",
        success: "#7fae6a",
        danger: "#c75c4a",
      },
      dockStyle: { background: "rgba(43,33,24,0.72)", border: "#55402a", iconGlow: "#e0a85c66" },
      widgetStyle: { background: "rgba(43,33,24,0.7)", border: "#55402a" },
    },
  },
  "sunset-music": {
    id: "sunset-music",
    name: "Sunset Music Room",
    images: { day: sunsetMusicDay },
    felixPosition: { left: "14%", top: "94%" },
    hotspots: {
      desk: { left: "38%", top: "45%", width: "30%", height: "40%" },
      turntable: { left: "2%", top: "68%", width: "32%", height: "20%" },
    },
    roomPalette: {
      palette: {
        background: "#2e1c22",
        backgroundGradient: "linear-gradient(180deg, #4a2a2e 0%, #1f1218 100%)",
        surface: "#432a2c",
        surfaceAlt: "#35211f",
        border: "#6b3f3a",
        primary: "#e8824a",
        primaryHover: "#f2995c",
        secondary: "#c9637a",
        accent: "#f4a25e",
        textPrimary: "#fbe9dd",
        textSecondary: "#e8c3ad",
        textMuted: "#b9876f",
        success: "#8bb86a",
        danger: "#d85a52",
      },
      dockStyle: { background: "rgba(46,28,34,0.72)", border: "#6b3f3a", iconGlow: "#f4a25e66" },
      widgetStyle: { background: "rgba(46,28,34,0.7)", border: "#6b3f3a" },
    },
  },
};

export const ROOM_ORDER: RoomId[] = ["forest", "sunset-music"];

/** Applies a room's own palette to the same CSS custom properties the
 * seasonal theme engine uses (see themes/index.ts's applyThemeToDocument),
 * so window chrome matches the room photo's warmth instead of clashing with
 * whatever seasonal theme happens to be active. Room choice wins over the
 * seasonal theme for these specific color variables; the seasonal theme
 * still controls the font and ambient effects (snow, petals, ...). */
export function applyRoomPaletteToDocument(room: RoomDefinition) {
  const root = document.documentElement;
  const p = room.roomPalette.palette;
  root.style.setProperty("--felix-bg", p.background);
  root.style.setProperty("--felix-bg-gradient", p.backgroundGradient);
  root.style.setProperty("--felix-surface", p.surface);
  root.style.setProperty("--felix-surface-alt", p.surfaceAlt);
  root.style.setProperty("--felix-border", p.border);
  root.style.setProperty("--felix-primary", p.primary);
  root.style.setProperty("--felix-primary-hover", p.primaryHover);
  root.style.setProperty("--felix-secondary", p.secondary);
  root.style.setProperty("--felix-accent", p.accent);
  root.style.setProperty("--felix-text-primary", p.textPrimary);
  root.style.setProperty("--felix-text-secondary", p.textSecondary);
  root.style.setProperty("--felix-text-muted", p.textMuted);
  root.style.setProperty("--felix-success", p.success);
  root.style.setProperty("--felix-danger", p.danger);
  root.style.setProperty("--felix-dock-bg", room.roomPalette.dockStyle.background);
  root.style.setProperty("--felix-dock-border", room.roomPalette.dockStyle.border);
  root.style.setProperty("--felix-dock-glow", room.roomPalette.dockStyle.iconGlow);
  root.style.setProperty("--felix-widget-bg", room.roomPalette.widgetStyle.background);
  root.style.setProperty("--felix-widget-border", room.roomPalette.widgetStyle.border);
}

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
