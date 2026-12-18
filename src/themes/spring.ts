import type { ThemeDefinition } from "@/types";

/**
 * Spring — pastel blossoms and soft green, a gentle daylight palette.
 * Same art-direction bar as Christmas Wonderland.
 */
export const springTheme: ThemeDefinition = {
  id: "spring",
  name: "Blossom Morning",
  description: "Pastel blossoms and soft green hills under a warm, gentle sky.",
  palette: {
    background: "#16271d",
    backgroundGradient:
      "radial-gradient(circle at 80% 20%, rgba(244,235,221,0.16) 0%, transparent 45%), " +
      "radial-gradient(circle at 15% 80%, rgba(61,107,76,0.35) 0%, transparent 55%), " +
      "linear-gradient(160deg, #2a3a2e 0%, #16271d 55%, #173423 100%)",
    surface: "rgba(36, 56, 40, 0.72)",
    surfaceAlt: "rgba(44, 68, 50, 0.6)",
    border: "rgba(243, 205, 216, 0.24)",
    primary: "#5f8f52",
    primaryHover: "#72a364",
    secondary: "#8a2c2c",
    accent: "#f3cdd8",
    textPrimary: "#f4ebdd",
    textSecondary: "#d9e3cf",
    textMuted: "#8fa68c",
    success: "#4c9a6a",
    danger: "#c1462f",
  },
  wallpaper: "/wallpapers/spring/spring-blossom.svg",
  dockStyle: {
    background: "linear-gradient(180deg, rgba(44,68,50,0.55) 0%, rgba(23,52,35,0.55) 100%)",
    border: "rgba(243, 205, 216, 0.3)",
    iconGlow: "rgba(243, 205, 216, 0.5)",
  },
  widgetStyle: {
    background: "rgba(36, 56, 40, 0.65)",
    border: "rgba(243, 205, 216, 0.22)",
  },
  ambientEffect: "petals",
  ambientSound: "/themes/spring/ambient.mp3",
  companionOutfit: "spring-cardigan",
  fontDisplay: "'Fraunces', serif",
};
