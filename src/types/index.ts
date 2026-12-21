/**
 * Core domain types shared across the whole FELIX frontend.
 * Keeping these in one place means every future module (Books, Music,
 * Planner, FELIX AI, Stray Kids, Arcade, ...) integrates against the same
 * window/app/theme contracts instead of re-deriving them.
 */

// ---------------------------------------------------------------------------
// Applications / modules
// ---------------------------------------------------------------------------

/** Every launchable surface in FELIX registers itself under one of these ids. */
export type AppId =
  | "home"
  | "felix-ai"
  | "books"
  | "music"
  | "planner"
  | "wellness"
  | "arcade"
  | "study"
  | "creative"
  | "instruments"
  | "stray-kids"
  | "settings";

export interface AppDefinition {
  id: AppId;
  title: string;
  /** Lucide icon name, resolved by the Dock/Launcher. */
  icon: string;
  description: string;
  /** Default size for a newly-opened window, in CSS pixels. */
  defaultSize: { width: number; height: number };
  minSize?: { width: number; height: number };
  /** Modules not yet implemented render a "Coming in Phase N" placeholder. */
  status: "available" | "placeholder";
  /** Which build phase (per DEVELOPMENT_STATUS.md) ships this module. */
  phase: number;
}

// ---------------------------------------------------------------------------
// Window manager
// ---------------------------------------------------------------------------

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ManagedWindow {
  /** Unique per open instance — an app can be opened more than once. */
  instanceId: string;
  appId: AppId;
  title: string;
  rect: Rect;
  /** Rect to restore to after un-maximizing. */
  restoreRect: Rect | null;
  zIndex: number;
  minimized: boolean;
  maximized: boolean;
  focused: boolean;
}

// ---------------------------------------------------------------------------
// Theme engine
// ---------------------------------------------------------------------------

export type ThemeId =
  | "cozy-study"
  | "christmas"
  | "halloween"
  | "diwali"
  | "rainy-days"
  | "spring"
  | "summer"
  | "autumn"
  | "winter"
  | "minimal-dark";

export interface ThemePalette {
  background: string;
  backgroundGradient: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  primary: string;
  primaryHover: string;
  secondary: string;
  accent: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  success: string;
  danger: string;
}

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  description: string;
  palette: ThemePalette;
  wallpaper: string;
  dockStyle: {
    background: string;
    border: string;
    iconGlow: string;
  };
  widgetStyle: {
    background: string;
    border: string;
  };
  /** Name of an ambient/ wallpaper overlay effect component, if any. */
  ambientEffect?: "snowfall" | "rain" | "fireflies" | "falling-leaves" | "petals" | null;
  ambientSound?: string | null;
  companionOutfit: CompanionOutfitId;
  fontDisplay: string;
}

export interface ThemeSchedule {
  themeId: ThemeId;
  /** MM-DD, inclusive start/end for automatic seasonal switching. */
  startDate: string;
  endDate: string;
  enabled: boolean;
}

// ---------------------------------------------------------------------------
// Companion
// ---------------------------------------------------------------------------

export type CompanionAnimationState =
  | "idle"
  | "blink"
  | "happy"
  | "excited"
  | "sleepy"
  | "sleeping"
  | "thinking"
  | "talking"
  | "surprised"
  | "waving"
  | "working"
  | "sad"
  | "celebrating"
  | "walking"
  | "reading"
  | "studying"
  | "dancing"
  | "listening-music";

export interface CompanionPosition {
  x: number;
  y: number;
}

/** Outfits a theme can dress Felix in, or that the user can pick explicitly. */
export type CompanionOutfitId =
  | "default"
  | "christmas-sweater"
  | "diwali-kurta"
  | "halloween-cloak"
  | "spring-cardigan";

/** A user-selectable resting mood for Felix's idle pose, independent of the
 * reactive `CompanionAnimationState` overlays (talking, working, etc.), which
 * still take priority whenever one is active. */
export type CompanionExpression = "calm" | "cheerful" | "sleepy-eyed" | "focused";

// ---------------------------------------------------------------------------
// Room environment: real time-of-day + real weather
// ---------------------------------------------------------------------------

/** Six time-of-day bands the illustrated room's lighting is classified into,
 * derived from the real system clock (see roomEnvironment.ts). */
export type RoomTimePhase =
  | "early-morning"
  | "late-morning"
  | "afternoon"
  | "sunset"
  | "dusk"
  | "night";

/** Collapsed from the weather provider's real condition codes — never
 * invented client-side. "unknown" is the honest state while loading or when
 * the service is unavailable, and renders a neutral, weather-agnostic room. */
export type WeatherCondition = "clear" | "cloudy" | "rain" | "storm" | "snow" | "unknown";

export interface WeatherSnapshot {
  condition: WeatherCondition;
  temperatureC: number;
  locationName: string;
  /** Epoch ms of the last successful fetch, shown to the user as "updated X ago". */
  updatedAt: number;
}

export interface WeatherLocation {
  name: string;
  latitude: number;
  longitude: number;
}

/** Which real illustrated room photo is the desktop's background. Each one
 * is a licensed image bundled under src/assets/rooms/ — see roomBackgrounds.ts
 * for the exact files and which atmosphere each is used for. */
export type RoomId = "forest" | "sunset-music";

// ---------------------------------------------------------------------------
// Settings (mirrors src-tauri/migrations settings table)
// ---------------------------------------------------------------------------

export interface AppSettings {
  activeTheme: ThemeId;
  autoThemeSwitching: boolean;
  dockPosition: "bottom" | "left" | "right";
  dockSize: number;
  animationIntensity: "full" | "reduced" | "minimal";
  companionEnabled: boolean;
  companionSize: number;
  companionIdleBehavior: boolean;
  launchAtStartup: boolean;
  startMinimized: boolean;
  closeToTray: boolean;
  /** "room" = the immersive 3D cozy room; "classic" = the flat wallpaper. */
  desktopEnvironment: "room" | "classic";
  /** "auto" picks high/low from a real WebGL2-capability check; a user override sticks. */
  roomGraphicsQuality: "auto" | "high" | "low";
  /** "auto" follows the active theme's `companionOutfit`; anything else is an
   * explicit user override that sticks across theme changes. */
  companionOutfit: "auto" | CompanionOutfitId;
  companionExpression: CompanionExpression;
  /** "auto" reads real local time + real weather to pick the room's lighting
   * and sky; "manual" lets the user pin one time phase for QA/preference. */
  roomAtmosphereMode: "auto" | "manual";
  manualRoomTimePhase: RoomTimePhase;
  /** "auto" asks browser geolocation once and remembers the result; "manual"
   * always uses weatherLocation below. Never silently assumes a city. */
  weatherLocationMode: "auto" | "manual";
  weatherLocation: WeatherLocation | null;
  weatherEnabled: boolean;
  activeRoom: RoomId;
  /** Candle/lantern/lamp flicker glow + floating dust-mote particles over
   * the illustrated room. Purely decorative, so it's the one atmosphere
   * setting with an explicit off switch — see RoomAmbientEffects. */
  roomAmbientEffectsEnabled: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  activeTheme: "cozy-study",
  autoThemeSwitching: false,
  dockPosition: "bottom",
  dockSize: 64,
  animationIntensity: "full",
  companionEnabled: true,
  companionSize: 180,
  companionIdleBehavior: true,
  launchAtStartup: false,
  startMinimized: false,
  closeToTray: true,
  desktopEnvironment: "room",
  roomGraphicsQuality: "auto",
  companionOutfit: "auto",
  companionExpression: "calm",
  roomAtmosphereMode: "auto",
  manualRoomTimePhase: "afternoon",
  weatherLocationMode: "auto",
  weatherLocation: null,
  weatherEnabled: true,
  activeRoom: "forest",
  roomAmbientEffectsEnabled: true,
};
