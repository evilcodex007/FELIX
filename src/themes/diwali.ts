import type { ThemeDefinition } from "@/types";

/**
 * Diwali — warm gold and amber, diyas lit along the ground and fireworks
 * catching the night sky. Same art-direction bar as Christmas Wonderland.
 */
export const diwaliTheme: ThemeDefinition = {
  id: "diwali",
  name: "Festival of Lights",
  description: "Warm gold and amber, diyas glowing along the ground beneath a firework sky.",
  palette: {
    background: "#1a0d12",
    backgroundGradient:
      "radial-gradient(circle at 50% 22%, rgba(246,217,152,0.18) 0%, transparent 50%), " +
      "radial-gradient(circle at 85% 80%, rgba(138,44,44,0.3) 0%, transparent 55%), " +
      "linear-gradient(160deg, #3a1a1c 0%, #2b1420 55%, #1a0d12 100%)",
    surface: "rgba(58, 26, 28, 0.72)",
    surfaceAlt: "rgba(74, 37, 24, 0.6)",
    border: "rgba(215, 173, 101, 0.28)",
    primary: "#8a2c2c",
    primaryHover: "#a63737",
    secondary: "#6b3a14",
    accent: "#f6d998",
    textPrimary: "#f8ecd9",
    textSecondary: "#e3cba6",
    textMuted: "#a98f6f",
    success: "#4c9a6a",
    danger: "#c1462f",
  },
  wallpaper: "/wallpapers/diwali/diwali-lights.svg",
  dockStyle: {
    background: "linear-gradient(180deg, rgba(74,37,24,0.55) 0%, rgba(58,26,28,0.55) 100%)",
    border: "rgba(246, 217, 152, 0.35)",
    iconGlow: "rgba(246, 217, 152, 0.6)",
  },
  widgetStyle: {
    background: "rgba(58, 26, 28, 0.65)",
    border: "rgba(246, 217, 152, 0.25)",
  },
  ambientEffect: "fireflies",
  ambientSound: "/themes/diwali/ambient.mp3",
  companionOutfit: "diwali-kurta",
  fontDisplay: "'Fraunces', serif",
};
