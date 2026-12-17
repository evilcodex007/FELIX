import { useMemo } from "react";

/**
 * Restrained CSS-driven snowfall — a fixed set of flakes animated with
 * `transform`/`opacity` only (GPU-friendly, no layout thrash), matching the
 * spec's "avoid excessive particle effects" guidance for the Christmas
 * theme. Flake count and speed are intentionally modest for the target
 * i5-13420H / RTX 3050 laptop.
 */
export function SnowfallEffect() {
  const flakes = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        size: 2 + Math.random() * 4,
        duration: 9 + Math.random() * 10,
        delay: Math.random() * -18,
        opacity: 0.25 + Math.random() * 0.5,
      })),
    []
  );

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      {flakes.map((f) => (
        <span
          key={f.id}
          className="absolute top-0 rounded-full bg-white animate-snowfall"
          style={{
            left: `${f.left}%`,
            width: f.size,
            height: f.size,
            opacity: f.opacity,
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
          }}
        />
      ))}
    </div>
  );
}
