import { useThemeStore } from "@/stores/themeStore";
import { getTheme } from "@/themes";
import { SnowfallEffect } from "./ambient/SnowfallEffect";
import { ParticleField } from "./ambient/ParticleField";

/**
 * Renders the active theme's wallpaper image plus its ambient overlay
 * effect (snowfall for Christmas, etc). Kept as its own layer, below the
 * desktop widgets, dock and windows, so swapping a wallpaper or toggling
 * an effect never has to touch the rest of the desktop shell.
 */
export function Wallpaper() {
  const themeId = useThemeStore((s) => s.themeId);
  const theme = getTheme(themeId);

  return (
    <div className="absolute inset-0 overflow-hidden" aria-hidden>
      <div
        className="absolute inset-0 transition-[background] duration-700"
        style={{ background: theme.palette.backgroundGradient }}
      />
      <img
        src={theme.wallpaper}
        alt=""
        className="absolute inset-0 w-full h-full object-cover opacity-90 mix-blend-soft-light"
        draggable={false}
      />
      {theme.ambientEffect === "snowfall" && <SnowfallEffect />}
      {theme.ambientEffect &&
        theme.ambientEffect !== "snowfall" && (
          <ParticleField kind={theme.ambientEffect} color={theme.palette.accent} />
        )}
    </div>
  );
}
