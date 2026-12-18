import { useMemo } from "react";

export type ParticleKind = "rain" | "fireflies" | "falling-leaves" | "petals";

const KIND_CONFIG: Record<
  ParticleKind,
  { count: number; animation: string; shape: (color: string) => React.CSSProperties }
> = {
  rain: {
    count: 46,
    animation: "animate-rainfall",
    shape: (color) => ({
      width: 1.5,
      height: 14,
      background: `linear-gradient(to bottom, transparent, ${color})`,
      borderRadius: 2,
    }),
  },
  fireflies: {
    count: 22,
    animation: "animate-glimmer",
    shape: (color) => ({
      width: 4,
      height: 4,
      borderRadius: "999px",
      background: color,
      boxShadow: `0 0 8px 2px ${color}`,
    }),
  },
  "falling-leaves": {
    count: 20,
    animation: "animate-drift",
    shape: (color) => ({
      width: 7,
      height: 7,
      borderRadius: "0 70% 0 70%",
      background: color,
    }),
  },
  petals: {
    count: 24,
    animation: "animate-drift",
    shape: (color) => ({
      width: 6,
      height: 6,
      borderRadius: "70% 10% 70% 10%",
      background: color,
    }),
  },
};

/**
 * A single restrained, GPU-friendly (transform/opacity only) particle
 * overlay shared by every ambient theme effect — rain, fireflies, falling
 * leaves, petals — so each seasonal theme gets a real atmospheric layer
 * without a bespoke effect component per theme.
 */
export function ParticleField({ kind, color }: { kind: ParticleKind; color: string }) {
  const config = KIND_CONFIG[kind];
  const particles = useMemo(
    () =>
      Array.from({ length: config.count }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        duration: 6 + Math.random() * 10,
        delay: Math.random() * -16,
        opacity: 0.25 + Math.random() * 0.55,
      })),
    [config.count]
  );

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      {particles.map((p) => (
        <span
          key={p.id}
          className={`absolute top-0 ${config.animation}`}
          style={{
            left: `${p.left}%`,
            opacity: p.opacity,
            animationDuration: `${p.duration}s`,
            animationDelay: `${p.delay}s`,
            ...config.shape(color),
          }}
        />
      ))}
    </div>
  );
}
