import type { ThemeDefinition } from "@/types";

/**
 * Christmas Wonderland — the default FELIX theme and the flagship of the
 * seasonal engine. Every surface (dock, windows, widgets, companion outfit)
 * reads from this single palette so the whole desktop reads as one themed
 * world instead of a dark dashboard with a wallpaper pasted on top.
 */
export const christmasTheme: ThemeDefinition = {
  id: "christmas",
  name: "Christmas Wonderland",
  description: "Warm burgundy and forest green, golden fairy lights and soft falling snow.",
  palette: {
    background: "#1b0f0f",
    backgroundGradient:
      "radial-gradient(circle at 20% 15%, rgba(212,162,76,0.12) 0%, transparent 45%), " +
      "radial-gradient(circle at 80% 80%, rgba(31,61,43,0.35) 0%, transparent 55%), " +
      "linear-gradient(160deg, #2a1414 0%, #1b0f0f 55%, #13271b 100%)",
    surface: "rgba(44, 24, 22, 0.72)",
    surfaceAlt: "rgba(58, 32, 29, 0.6)",
    border: "rgba(212, 162, 76, 0.25)",
    primary: "#8a2c2c",
    primaryHover: "#a63737",
    secondary: "#1f3d2b",
    accent: "#d4a24c",
    textPrimary: "#f3e6d8",
    textSecondary: "#d9c3ae",
    textMuted: "#9c8674",
    success: "#4c9a6a",
    danger: "#c1462f",
  },
  wallpaper: "/wallpapers/christmas/christmas-wonderland.svg",
  dockStyle: {
    background: "linear-gradient(180deg, rgba(58,15,15,0.55) 0%, rgba(19,39,27,0.55) 100%)",
    border: "rgba(212, 162, 76, 0.35)",
    iconGlow: "rgba(212, 162, 76, 0.55)",
  },
  widgetStyle: {
    background: "rgba(44, 24, 22, 0.65)",
    border: "rgba(212, 162, 76, 0.22)",
  },
  ambientEffect: "snowfall",
  ambientSound: "/themes/christmas/ambient.mp3",
  companionOutfit: "christmas-sweater",
  fontDisplay: "'Fraunces', serif",
};
