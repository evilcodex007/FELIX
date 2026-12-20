import type { ThemeDefinition } from "@/types";

export const cozyStudyTheme: ThemeDefinition = {
  id: "cozy-study",
  name: "Cozy Study",
  description: "The warm wood, cream, and violet study where Felix lives.",
  palette: {
    background: "#241a22",
    backgroundGradient: "linear-gradient(160deg, #2c2030 0%, #241a22 45%, #1c1420 100%)",
    surface: "#2f2430",
    surfaceAlt: "#3a2c3a",
    border: "#55415a",
    primary: "#c17a53",
    primaryHover: "#d08f68",
    secondary: "#6b8e5a",
    accent: "#9b7fc2",
    textPrimary: "#f3e6d8",
    textSecondary: "#cdb8c9",
    textMuted: "#9a84a0",
    success: "#6b8e5a",
    danger: "#c2645a",
  },
  wallpaper: "/wallpapers/cozy-study/cozy-study.svg",
  dockStyle: {
    background: "rgba(47, 36, 48, 0.72)",
    border: "rgba(155, 127, 194, 0.35)",
    iconGlow: "#9b7fc2",
  },
  widgetStyle: {
    background: "rgba(47, 36, 48, 0.8)",
    border: "rgba(177, 141, 154, 0.3)",
  },
  ambientEffect: "fireflies",
  ambientSound: null,
  companionOutfit: "default",
  fontDisplay: "'Fraunces', serif",
};
