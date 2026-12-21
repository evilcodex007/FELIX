import type { ThemeDefinition, ThemeId } from "@/types";
import { christmasTheme } from "./christmas";
import { minimalDarkTheme } from "./minimal-dark";
import { halloweenTheme } from "./halloween";
import { diwaliTheme } from "./diwali";
import { springTheme } from "./spring";
import { plannedThemes } from "./planned-themes";
import { cozyStudyTheme } from "./cozy-study";

export const THEME_REGISTRY: Record<ThemeId, ThemeDefinition> = {
  "cozy-study": cozyStudyTheme,
  christmas: christmasTheme,
  "minimal-dark": minimalDarkTheme,
  halloween: halloweenTheme,
  diwali: diwaliTheme,
  spring: springTheme,
  "rainy-days": plannedThemes["rainy-days"]!,
  summer: plannedThemes.summer!,
  autumn: plannedThemes.autumn!,
  winter: plannedThemes.winter!,
};

export const THEME_ORDER: ThemeId[] = [
  "cozy-study",
  "christmas",
  "winter",
  "halloween",
  "diwali",
  "rainy-days",
  "spring",
  "summer",
  "autumn",
  "minimal-dark",
];

export function getTheme(id: ThemeId): ThemeDefinition {
  return THEME_REGISTRY[id] ?? christmasTheme;
}

/** Applies a theme's palette to CSS custom properties on :root so every
 * component — including ones that don't import the theme store directly —
 * picks up the change instantly. */
export function applyThemeToDocument(theme: ThemeDefinition) {
  const root = document.documentElement;
  const p = theme.palette;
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
  root.style.setProperty("--felix-dock-bg", theme.dockStyle.background);
  root.style.setProperty("--felix-dock-border", theme.dockStyle.border);
  root.style.setProperty("--felix-dock-glow", theme.dockStyle.iconGlow);
  root.style.setProperty("--felix-widget-bg", theme.widgetStyle.background);
  root.style.setProperty("--felix-widget-border", theme.widgetStyle.border);
  root.style.setProperty("--felix-font-display", theme.fontDisplay);
  root.dataset.theme = theme.id;
}

export * from "./christmas";
