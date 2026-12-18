import type { ThemeDefinition } from "@/types";

/**
 * Halloween — deep plum and midnight purple, a quiet haunted-manor night
 * rather than a cartoon-spooky palette. Same art-direction bar as
 * Christmas Wonderland: every surface (dock, windows, widgets, companion
 * outfit) reads from this one palette.
 */
export const halloweenTheme: ThemeDefinition = {
  id: "halloween",
  name: "Midnight Manor",
  description: "Deep plum and midnight purple, a crescent moon over a quiet haunted manor.",
  palette: {
    background: "#160a1f",
    backgroundGradient:
      "radial-gradient(circle at 78% 18%, rgba(138,91,176,0.18) 0%, transparent 45%), " +
      "radial-gradient(circle at 15% 75%, rgba(58,31,77,0.4) 0%, transparent 55%), " +
      "linear-gradient(160deg, #241233 0%, #160a1f 55%, #110a18 100%)",
    surface: "rgba(36, 18, 51, 0.72)",
    surfaceAlt: "rgba(48, 26, 66, 0.6)",
    border: "rgba(199, 161, 224, 0.22)",
    primary: "#5d3482",
    primaryHover: "#714096",
    secondary: "#8a2c2c",
    accent: "#c7a1e0",
    textPrimary: "#f1e6fa",
    textSecondary: "#d6c3e8",
    textMuted: "#9c86b4",
    success: "#4c9a6a",
    danger: "#c1462f",
  },
  wallpaper: "/wallpapers/halloween/halloween-manor.svg",
  dockStyle: {
    background: "linear-gradient(180deg, rgba(58,31,77,0.55) 0%, rgba(22,10,31,0.55) 100%)",
    border: "rgba(199, 161, 224, 0.3)",
    iconGlow: "rgba(199, 161, 224, 0.5)",
  },
  widgetStyle: {
    background: "rgba(36, 18, 51, 0.65)",
    border: "rgba(199, 161, 224, 0.2)",
  },
  ambientEffect: "fireflies",
  ambientSound: "/themes/halloween/ambient.mp3",
  companionOutfit: "halloween-cloak",
  fontDisplay: "'Fraunces', serif",
};
