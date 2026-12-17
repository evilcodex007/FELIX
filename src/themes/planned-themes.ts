import type { ThemeDefinition, ThemeId } from "@/types";
import { minimalDarkTheme } from "./minimal-dark";

/**
 * Seasonal themes scheduled for later phases (section 8 of the FELIX spec:
 * Halloween, Diwali, Rainy Days, Spring, Summer, Autumn, Winter, Custom).
 *
 * Phase 1 ships the *engine* and proves it end-to-end with two fully
 * art-directed themes (Christmas Wonderland, Minimal Dark). Rather than
 * leave the theme switcher with nothing to show for the remaining ids —
 * or silently drop them — each one here is registered as a real
 * ThemeDefinition derived from Minimal Dark's palette shape, clearly
 * labelled "not yet art-directed" in its description, so:
 *   1. the switching system, persistence and scheduling can be fully
 *      exercised against all 9 themes today, and
 *   2. shipping the real palette/wallpaper/ambient-effect for one of them
 *      later is a pure data change — nothing in the engine, store or UI
 *      needs to be touched.
 */
function placeholder(id: ThemeId, name: string, accent: string): ThemeDefinition {
  return {
    ...minimalDarkTheme,
    id,
    name,
    description: `${name} is scheduled for a later phase — this is a functional placeholder, not the final art direction.`,
    palette: { ...minimalDarkTheme.palette, accent },
    companionOutfit: "default",
  };
}

export const plannedThemes: Partial<Record<ThemeId, ThemeDefinition>> = {
  halloween: placeholder("halloween", "Halloween", "#c97b3c"),
  diwali: placeholder("diwali", "Diwali", "#d4a24c"),
  "rainy-days": placeholder("rainy-days", "Rainy Days", "#6b8a9e"),
  spring: placeholder("spring", "Spring", "#8fbf7f"),
  summer: placeholder("summer", "Summer", "#f2c14e"),
  autumn: placeholder("autumn", "Autumn", "#c1622d"),
  winter: placeholder("winter", "Winter", "#9fb8c9"),
};
