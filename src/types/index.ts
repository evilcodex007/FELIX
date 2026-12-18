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
  companionOutfit: string;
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
  | "hover-reaction"
  | "walking"
  | "reading"
  | "studying"
  | "dancing"
  | "listening-music";

export interface CompanionPosition {
  x: number;
  y: number;
}

/** Emitted by the main window, consumed by the companion window. */
export interface DockHoverEvent {
  appId: AppId | null;
  /** Global (screen) coordinates of the hovered dock icon's center. */
  screenX: number;
  screenY: number;
  /** Which animation state Felix should play while hovering this app
   * (Phase 2: per-app reactions — Books->thinking, Music->happy, ...). */
  expression?: CompanionAnimationState;
}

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
}

export const DEFAULT_SETTINGS: AppSettings = {
  activeTheme: "christmas",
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
};
