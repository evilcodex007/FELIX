import type { ThemeDefinition } from "@/types";

/** A clean, low-chroma fallback theme — useful for testing and for users
 * who want FELIX's shell without seasonal decoration. */
export const minimalDarkTheme: ThemeDefinition = {
  id: "minimal-dark",
  name: "Minimal Dark",
  description: "A quiet, neutral desktop with no seasonal decoration.",
  palette: {
    background: "#121214",
    backgroundGradient: "linear-gradient(160deg, #18181b 0%, #0d0d0f 100%)",
    surface: "rgba(30, 30, 33, 0.72)",
    surfaceAlt: "rgba(40, 40, 44, 0.6)",
    border: "rgba(255, 255, 255, 0.08)",
    primary: "#6366f1",
    primaryHover: "#7678f5",
    secondary: "#334155",
    accent: "#a5b4fc",
    textPrimary: "#f4f4f5",
    textSecondary: "#c6c6cc",
    textMuted: "#87878f",
    success: "#4ade80",
    danger: "#f87171",
  },
  wallpaper: "/wallpapers/christmas/minimal-dark.svg",
  dockStyle: {
    background: "rgba(24,24,27,0.55)",
    border: "rgba(255,255,255,0.08)",
    iconGlow: "rgba(165,180,252,0.4)",
  },
  widgetStyle: {
    background: "rgba(30,30,33,0.65)",
    border: "rgba(255,255,255,0.08)",
  },
  ambientEffect: null,
  ambientSound: null,
  companionOutfit: "default",
  fontDisplay: "'Inter', sans-serif",
};
