import { describe, expect, it } from "vitest";
import { THEME_ORDER, THEME_REGISTRY, getTheme } from "@/themes";
import type { ThemeId } from "@/types";

describe("theme registry", () => {
  it("has a registered ThemeDefinition for every id in THEME_ORDER", () => {
    for (const id of THEME_ORDER) {
      expect(THEME_REGISTRY[id]).toBeDefined();
      expect(THEME_REGISTRY[id].id).toBe(id);
    }
  });

  it("every theme defines a complete palette (no missing colors)", () => {
    const requiredKeys: (keyof (typeof THEME_REGISTRY)["christmas"]["palette"])[] = [
      "background",
      "backgroundGradient",
      "surface",
      "surfaceAlt",
      "border",
      "primary",
      "primaryHover",
      "secondary",
      "accent",
      "textPrimary",
      "textSecondary",
      "textMuted",
      "success",
      "danger",
    ];
    for (const theme of Object.values(THEME_REGISTRY)) {
      for (const key of requiredKeys) {
        expect(theme.palette[key]).toBeTruthy();
      }
    }
  });

  it("falls back to Christmas for an unknown theme id", () => {
    const theme = getTheme("does-not-exist" as ThemeId);
    expect(theme.id).toBe("christmas");
  });

  it("defaults FELIX's active theme to Christmas Wonderland", () => {
    expect(getTheme("christmas").name).toBe("Christmas Wonderland");
  });
});
